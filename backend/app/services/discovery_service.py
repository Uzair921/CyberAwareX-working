"""
Agentless asset discovery: TCP port scan (liveness + OS fingerprint),
SNMP probe (network devices), and SSH probe (Linux servers).
Designed to be resilient: any single host/probe failure is caught and skipped,
never crashes the overall scan.
"""
import socket
import ipaddress
import concurrent.futures
from datetime import datetime, timezone

# Ports we check per host, and what they hint at
COMMON_PORTS = {
    22: "ssh",       # Linux/Unix
    135: "rpc",      # Windows
    445: "smb",      # Windows
    3389: "rdp",     # Windows
    161: "snmp",     # Network device (routers/switches/printers/firewalls)
    80: "http",
    443: "https",
}

MAX_HOSTS_PER_SCAN = 256  # safety cap (a /24 network)


def _parse_targets(ip_range: str) -> list[str]:
    """Accepts a single IP, comma-separated IPs, or CIDR notation. Returns a list of IP strings."""
    ip_range = ip_range.strip()
    targets = []
    if "/" in ip_range:
        network = ipaddress.ip_network(ip_range, strict=False)
        targets = [str(ip) for ip in network.hosts()]
    elif "," in ip_range:
        targets = [p.strip() for p in ip_range.split(",") if p.strip()]
    else:
        targets = [ip_range]

    if len(targets) > MAX_HOSTS_PER_SCAN:
        raise ValueError(f"Too many hosts ({len(targets)}). Max {MAX_HOSTS_PER_SCAN} per scan.")
    return targets


def _scan_ports(ip: str, ports: dict, timeout: float = 0.5) -> list[int]:
    """TCP connect scan (no raw sockets / root privileges needed)."""
    open_ports = []
    for port in ports:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.settimeout(timeout)
                result = s.connect_ex((ip, port))
                if result == 0:
                    open_ports.append(port)
        except Exception:
            continue
    return open_ports


def _guess_type(open_ports: list[int]) -> str:
    if 161 in open_ports and not (445 in open_ports or 3389 in open_ports or 22 in open_ports):
        return "network_device"
    if 445 in open_ports or 3389 in open_ports or 135 in open_ports:
        return "windows"
    if 22 in open_ports:
        return "linux"
    if open_ports:
        return "unknown"
    return "offline"


def _reverse_dns(ip: str, timeout: float = 1.0) -> str:
    """Try to resolve a hostname via reverse DNS (PTR record). Returns None on failure."""
    try:
        socket.setdefaulttimeout(timeout)
        name, _, _ = socket.gethostbyaddr(ip)
        return name.split('.')[0]
    except Exception:
        return None
    finally:
        socket.setdefaulttimeout(None)


def _get_mac_from_arp(ip: str) -> str:
    """Read the local ARP table (only works if the scanner is on the same L2 network as the target)."""
    try:
        with open('/proc/net/arp') as f:
            for line in f.readlines()[1:]:
                parts = line.split()
                if len(parts) >= 4 and parts[0] == ip:
                    mac = parts[3]
                    if mac and mac != '00:00:00:00:00:00':
                        return mac
    except Exception:
        pass
    return None


def _netbios_probe(ip: str, timeout: float = 1.5) -> str:
    """Query NetBIOS Name Service (UDP/137) for the Windows computer name. No credentials needed."""
    try:
        import struct
        header = struct.pack('>HHHHHH', 0xABCD, 0x0000, 1, 0, 0, 0)
        raw_name = b'*' + b'\x00' * 15
        encoded_name = bytearray()
        for b in raw_name:
            encoded_name.append(0x41 + (b >> 4))
            encoded_name.append(0x41 + (b & 0x0F))
        question = bytes([32]) + bytes(encoded_name) + b'\x00' + struct.pack('>HH', 0x21, 0x01)
        packet = header + question

        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.settimeout(timeout)
            s.sendto(packet, (ip, 137))
            data, _ = s.recvfrom(1024)
            if len(data) < 57:
                return None
            num_names = data[56]
            if num_names < 1:
                return None
            name = data[57:57 + 15].decode('ascii', errors='ignore').strip()
            return name or None
    except Exception:
        return None


def _ssh_probe(ip: str, username: str, password: str, timeout: float = 4.0) -> dict:
    """Connect via SSH and collect basic system info. Returns {} on any failure."""
    try:
        import paramiko
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
        client.connect(ip, username=username, password=password, timeout=timeout, banner_timeout=timeout)

        def run(cmd):
            try:
                stdin, stdout, stderr = client.exec_command(cmd, timeout=timeout)
                return stdout.read().decode(errors="ignore").strip()
            except Exception:
                return ""

        hostname = run("hostname")
        os_info = run("uname -a")
        os_name = "Linux"
        os_version = os_info.split()[2] if len(os_info.split()) > 2 else ""

        client.close()
        return {
            "hostname": hostname or None,
            "os_name": os_name,
            "os_version": os_version or None,
        }
    except Exception:
        return {}


def _snmp_probe(ip: str, community: str = "public", timeout: float = 2.0) -> dict:
    """SNMP GET for sysDescr/sysName (SNMPv2c). Returns {} on any failure (device may not support SNMP)."""
    try:
        import asyncio
        from pysnmp.hlapi.v3arch.asyncio import (
            get_cmd, SnmpEngine, CommunityData, UdpTransportTarget,
            ContextData, ObjectType, ObjectIdentity
        )

        async def _query():
            snmp_engine = SnmpEngine()
            errorIndication, errorStatus, errorIndex, varBinds = await get_cmd(
                snmp_engine,
                CommunityData(community, mpModel=1),
                await UdpTransportTarget.create((ip, 161), timeout=timeout, retries=0),
                ContextData(),
                ObjectType(ObjectIdentity("1.3.6.1.2.1.1.1.0")),  # sysDescr
                ObjectType(ObjectIdentity("1.3.6.1.2.1.1.5.0")),  # sysName
            )
            if errorIndication or errorStatus:
                return {}
            values = [str(vb[1]) for vb in varBinds]
            return {
                "sys_descr": values[0] if len(values) > 0 else None,
                "sys_name": values[1] if len(values) > 1 else None,
            }

        result = asyncio.run(_query())
        return result
    except Exception:
        return {}


def _probe_host(ip: str, ssh_username: str = None, ssh_password: str = None, snmp_community: str = None) -> dict:
    """Full probe of a single host: liveness, port scan, type guess, and (if applicable) SSH/SNMP enrichment."""
    open_ports = _scan_ports(ip, COMMON_PORTS)
    asset_type = _guess_type(open_ports)

    result = {
        "ip_address": ip,
        "asset_type": asset_type,
        "open_ports": open_ports,
        "hostname": None,
        "os_name": None,
        "os_version": None,
        "mac_address": None,
    }

    if asset_type == "offline":
        return result

    # Credential-free enrichment, applies to any live host
    result["mac_address"] = _get_mac_from_arp(ip)
    dns_name = _reverse_dns(ip)
    if dns_name:
        result["hostname"] = dns_name

    if asset_type == "windows":
        netbios_name = _netbios_probe(ip)
        if netbios_name:
            result["hostname"] = netbios_name
        if not result.get("os_name"):
            result["os_name"] = "Windows"

    if asset_type == "linux" and ssh_username and ssh_password:
        ssh_info = _ssh_probe(ip, ssh_username, ssh_password)
        result.update({k: v for k, v in ssh_info.items() if v})

    if asset_type == "network_device":
        snmp_info = _snmp_probe(ip, snmp_community or "public")
        if snmp_info.get("sys_name"):
            result["hostname"] = snmp_info["sys_name"]
        if snmp_info.get("sys_descr"):
            result["os_name"] = snmp_info["sys_descr"][:100]

    return result


def run_discovery(ip_range: str, ssh_username: str = None, ssh_password: str = None, snmp_community: str = None) -> list[dict]:
    """
    Scans a CIDR range / IP list concurrently and returns a list of probe results
    for every host that responded on at least one common port.
    """
    targets = _parse_targets(ip_range)
    results = []

    with concurrent.futures.ThreadPoolExecutor(max_workers=32) as executor:
        futures = {
            executor.submit(_probe_host, ip, ssh_username, ssh_password, snmp_community): ip
            for ip in targets
        }
        for future in concurrent.futures.as_completed(futures):
            try:
                res = future.result()
                if res["asset_type"] != "offline":
                    results.append(res)
            except Exception:
                continue

    return results
