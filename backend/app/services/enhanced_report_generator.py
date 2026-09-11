import re
from datetime import datetime
from typing import Dict
import hashlib

class EnhancedReportGenerator:
    @staticmethod
    def generate_complete_report(incident: Dict, iocs: Dict) -> Dict:
        title = incident.get('title', 'Unknown Incident')
        severity = incident.get('severity', 'medium').upper()
        date = incident.get('published_date', datetime.now().isoformat())
        source = incident.get('source', 'Unknown')
        status = incident.get('status', 'active').upper()
        description = incident.get('description', 'No description available')
        source_url = incident.get('source_url', '')
        
        report_id = hashlib.md5(str(incident).encode()).hexdigest()[:8].upper()
        
        report = f"""
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║     ██████╗██╗   ██╗██████╗ ███████╗██████╗  █████╗ ██╗    ██╗ █████╗ ██████╗ ███████╗██╗  ██╗
║    ██╔════╝╚██╗ ██╔╝██╔══██╗██╔════╝██╔══██╗██╔══██╗██║    ██║██╔══██╗██╔══██╗██╔════╝╚██╗██╔╝
║    ██║      ╚████╔╝ ██████╔╝█████╗  ██████╔╝███████║██║ █╗ ██║███████║██████╔╝█████╗   ╚███╔╝ 
║    ██║       ╚██╔╝  ██╔══██╗██╔══╝  ██╔══██╗██╔══██║██║███╗██║██╔══██║██╔══██╗██╔══╝   ██╔╝██╗
║    ╚██████╗   ██║   ██████╔╝███████╗██║  ██║██║  ██║╚███╔███╔╝██║  ██║██║  ██║███████╗██╔╝ ██╗
║     ╚═════╝   ╚═╝   ╚═════╝ ╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝ ╚══╝╚══╝ ╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═╝
║                                                                              ║
║                 🛡️ CYBER SECURITY INTELLIGENCE PLATFORM 🛡️                   ║
╚══════════════════════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════════════════════╗
║                           INCIDENT REPORT                                   ║
║                        {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}                              ║
╚══════════════════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────────────────────────────────────────────┐
│ TITLE: {title[:70]} │
├─────────────────────────────────────────────────────────────────────────────┤
│ SEVERITY: {severity}                                                         │
│ STATUS: {status}                                                             │
│ SOURCE: {source}                                                             │
│ DATE: {date[:19] if date else 'Unknown'}                                    │
│ REPORT ID: {report_id}                                                      │
└─────────────────────────────────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📝 EXECUTIVE SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This report provides a comprehensive analysis of a {severity.lower()} severity 
security incident identified as "{title}". The incident was reported by {source} 
on {date[:19] if date else 'an unknown date'}.

The threat actor has been observed engaging in malicious activities targeting
systems and infrastructure. Based on the analysis, this incident requires
immediate attention and remediation.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📝 DETAILED DESCRIPTION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{description}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 INDICATORS OF COMPROMISE (IoCs)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"""
        
        ioc_sections = [
            ('🌐 IP Addresses', iocs.get('ips', [])),
            ('🏷️ Domains', iocs.get('domains', [])),
            ('🔗 URLs', iocs.get('urls', [])),
            ('🔑 File Hashes', iocs.get('hashes', [])),
            ('📧 Emails', iocs.get('emails', []))
        ]
        
        total_iocs = sum(len(items) for _, items in ioc_sections)
        
        if total_iocs == 0:
            report += "⚠️ No indicators of compromise detected in this incident.\n\n"
        else:
            for icon, items in ioc_sections:
                if items:
                    report += f"{icon} ({len(items)})\n"
                    report += "─" * 50 + "\n"
                    for item in items[:15]:
                        report += f"  • {item}\n"
                    if len(items) > 15:
                        report += f"  ... and {len(items) - 15} more\n"
                    report += "\n"
                else:
                    report += f"{icon} No indicators detected\n\n"
        
        report += f"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🛡️ MITIGATION STEPS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. Immediately block the identified IP addresses at the firewall level
2. Configure IDS/IPS to alert on traffic to/from these IPs
3. Review firewall logs for any previous connections to these IPs
4. Implement geo-blocking if attacks originate from specific regions
5. Enable rate limiting and brute force protection
6. Update threat intelligence feeds with these IOCs
7. Conduct a thorough investigation of any compromised systems

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 SOURCE INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  • Report ID: {report_id}
  • Incident ID: {incident.get('id', 'N/A')}
  • Original Source: {source}
  • Source URL: {source_url if source_url else 'N/A'}
  • Report Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
  • Report Version: 3.0 (Enhanced Edition)

╔══════════════════════════════════════════════════════════════════════════════╗
║                    Defend Core One Threat Intelligence Platform                  ║
║                     © 2026 - All Rights Reserved                            ║
╚══════════════════════════════════════════════════════════════════════════════╝
"""
        
        return {'report': report, 'iocs': iocs}
