#!/usr/bin/env python3

import argparse
import csv
import getpass
import sys

import requests


def login(base_url, username, password):
    url = f"{base_url.rstrip('/')}/api/v1/auth/login"

    try:
        response = requests.post(
            url,
            data={
                "username": username,
                "password": password,
            },
            timeout=15,
        )
    except requests.RequestException as e:
        print(f"[-] Login request failed: {e}")
        sys.exit(1)

    if response.status_code != 200:
        print(f"[-] Login failed: HTTP {response.status_code}")
        print(response.text)
        sys.exit(1)

    data = response.json()

    if data.get("requires_mfa"):
        print("[-] MFA is enabled/required for this account.")
        print("    This script needs an MFA step before it can create assets.")
        sys.exit(1)

    token = data.get("access_token")

    if not token:
        print("[-] Login succeeded but no access_token was returned.")
        print(data)
        sys.exit(1)

    user = data.get("user", {})

    print(f"[+] Login successful: {user.get('username', username)}")
    print(f"[+] Role: {user.get('role', 'unknown')}")

    if user.get("role") != "org_admin":
        print("[-] This endpoint requires an org_admin user.")
        sys.exit(1)

    return token


def clean_value(value):
    if value is None:
        return None

    value = value.strip()

    if value == "":
        return None

    return value


def build_asset(row):
    """
    Convert CSV row into AssetCreate JSON.
    Only fields supported by AssetCreate are sent.
    """

    fields = [
        "name",
        "department_id",
        "asset_tag",
        "category",
        "asset_type",
        "status",
        "assigned_to_name",
        "serial_number",
        "vendor",
        "purchase_date",
        "purchase_cost",
        "warranty_expiry",
        "location",
        "notes",
        "ip_address",
        "hostname",
        "mac_address",
        "os_name",
        "os_version",
        "criticality",
        "exposure",
        "discovery_source",
        "last_seen",
    ]

    asset = {}

    for field in fields:
        value = clean_value(row.get(field))

        if value is not None:
            asset[field] = value

    if not asset.get("name"):
        raise ValueError("name is required")

    return asset


def create_asset(base_url, token, asset):
    url = f"{base_url.rstrip('/')}/api/v1/assets/"

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }

    try:
        response = requests.post(
            url,
            json=asset,
            headers=headers,
            timeout=30,
        )
    except requests.RequestException as e:
        return False, f"Request error: {e}"

    if response.status_code in (200, 201):
        try:
            data = response.json()
            return True, data
        except ValueError:
            return True, response.text

    return False, f"HTTP {response.status_code}: {response.text}"


def main():
    parser = argparse.ArgumentParser(
        description="Bulk create CyberAwareX assets from CSV"
    )

    parser.add_argument(
        "--url",
        default="http://127.0.0.1:8000",
        help="CyberAwareX backend URL",
    )

    parser.add_argument(
        "--username",
        required=True,
        help="Login username/email",
    )

    parser.add_argument(
        "--file",
        required=True,
        help="CSV file containing assets",
    )

    args = parser.parse_args()

    password = getpass.getpass("Password: ")

    token = login(
        args.url,
        args.username,
        password,
    )

    created = 0
    failed = 0

    try:
        with open(args.file, "r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)

            if not reader.fieldnames:
                print("[-] CSV file has no header.")
                sys.exit(1)

            if "name" not in reader.fieldnames:
                print("[-] CSV must contain a 'name' column.")
                sys.exit(1)

            for line_number, row in enumerate(reader, start=2):
                try:
                    asset = build_asset(row)
                except ValueError as e:
                    print(f"[-] Row {line_number}: {e}")
                    failed += 1
                    continue

                name = asset["name"]

                success, result = create_asset(
                    args.url,
                    token,
                    asset,
                )

                if success:
                    created += 1
                    print(f"[+] Created: {name}")
                else:
                    failed += 1
                    print(f"[-] Failed: {name}")
                    print(f"    {result}")

    except FileNotFoundError:
        print(f"[-] CSV file not found: {args.file}")
        sys.exit(1)

    except PermissionError:
        print(f"[-] Permission denied: {args.file}")
        sys.exit(1)

    print()
    print("=" * 40)
    print(f"Created : {created}")
    print(f"Failed  : {failed}")
    print("=" * 40)


if __name__ == "__main__":
    main()
