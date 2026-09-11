import requests
from bs4 import BeautifulSoup
import re
from datetime import datetime
from typing import Dict, List, Optional
import hashlib
import html2text
from urllib.parse import urlparse

class ThreatFeedReport:
    """Generate comprehensive reports from threat feeds with web scraping"""
    
    @staticmethod
    def scrape_feed_content(url: str) -> Dict:
        """Scrape complete content from feed URL"""
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5'
            }
            response = requests.get(url, headers=headers, timeout=30)
            
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')
                
                # Remove script and style
                for tag in soup(['script', 'style', 'nav', 'footer', 'header', 'aside']):
                    tag.decompose()
                
                # Get title
                title = soup.title.string.strip() if soup.title else "Unknown"
                
                # Get all headings
                headings = []
                for h in soup.find_all(['h1', 'h2', 'h3']):
                    text = h.get_text().strip()
                    if text and len(text) > 5:
                        headings.append(text)
                
                # Get all paragraphs
                paragraphs = []
                for p in soup.find_all('p'):
                    text = p.get_text().strip()
                    if text and len(text) > 50:
                        paragraphs.append(text)
                
                # Get all links
                links = []
                for a in soup.find_all('a', href=True):
                    href = a.get('href')
                    text = a.get_text().strip()
                    if href and href.startswith('http') and text:
                        links.append({'text': text[:50], 'url': href})
                
                # Get images
                images = []
                for img in soup.find_all('img', src=True):
                    src = img.get('src')
                    alt = img.get('alt', '')
                    if src and src.startswith('http'):
                        images.append({'src': src, 'alt': alt[:50]})
                
                # Get author/date if available
                author = "Unknown"
                date = "Unknown"
                
                # Try to find author
                author_selectors = ['.author', '.byline', '[rel="author"]', '.writer']
                for selector in author_selectors:
                    elem = soup.select_one(selector)
                    if elem:
                        author = elem.get_text().strip()
                        break
                
                # Try to find date
                date_selectors = ['.date', '.published', '.post-date', 'time', '.timestamp']
                for selector in date_selectors:
                    elem = soup.select_one(selector)
                    if elem:
                        date = elem.get_text().strip()
                        break
                
                # Extract IOCs
                full_text = " ".join(paragraphs)
                iocs = ThreatFeedReport.extract_iocs(full_text)
                
                # Calculate reading time
                word_count = len(full_text.split())
                reading_time = max(1, round(word_count / 200))
                
                return {
                    'success': True,
                    'title': title,
                    'headings': headings[:10],
                    'paragraphs': paragraphs[:20],
                    'full_content': "\n\n".join(paragraphs),
                    'word_count': word_count,
                    'reading_time': reading_time,
                    'links': links[:20],
                    'images': images[:10],
                    'author': author,
                    'date': date,
                    'iocs': iocs,
                    'url': url,
                    'scraped_at': datetime.now().isoformat()
                }
            else:
                return {'success': False, 'error': f'HTTP {response.status_code}'}
                
        except Exception as e:
            return {'success': False, 'error': str(e)}
    
    @staticmethod
    def extract_iocs(text: str) -> Dict:
        """Extract IOCs from text"""
        iocs = {
            'ips': [],
            'domains': [],
            'urls': [],
            'hashes': [],
            'emails': [],
            'cves': []
        }
        
        # IPs
        ip_pattern = r'\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b'
        iocs['ips'] = list(set(re.findall(ip_pattern, text)))
        iocs['ips'] = [ip for ip in iocs['ips'] if not ip.startswith('0.') and not ip.startswith('255.')]
        
        # Domains
        domain_pattern = r'\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b'
        iocs['domains'] = list(set(re.findall(domain_pattern, text)))
        iocs['domains'] = [d for d in iocs['domains'] if len(d) > 5 and '.' in d]
        
        # URLs
        url_pattern = r'https?://[^\s<>"\'{}|\\^`\[\]]+'
        iocs['urls'] = list(set(re.findall(url_pattern, text)))
        
        # Hashes (MD5, SHA1, SHA256)
        hash_patterns = {
            'MD5': r'\b[a-fA-F0-9]{32}\b',
            'SHA1': r'\b[a-fA-F0-9]{40}\b',
            'SHA256': r'\b[a-fA-F0-9]{64}\b'
        }
        for hash_type, pattern in hash_patterns.items():
            matches = re.findall(pattern, text)
            for m in matches:
                iocs['hashes'].append(f"{hash_type}:{m}")
        iocs['hashes'] = list(set(iocs['hashes']))
        
        # Emails
        email_pattern = r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'
        iocs['emails'] = list(set(re.findall(email_pattern, text)))
        
        # CVEs
        cve_pattern = r'CVE-\d{4}-\d+'
        iocs['cves'] = list(set(re.findall(cve_pattern, text)))
        
        return iocs
    
    @staticmethod
    def generate_feed_report(feed_data: Dict, scraped_data: Dict) -> str:
        """Generate comprehensive report from feed data"""
        
        title = feed_data.get('title', 'Unknown')
        source = feed_data.get('source', 'Unknown')
        category = feed_data.get('category', 'Unknown')
        published = feed_data.get('published_date', 'Unknown')
        summary = feed_data.get('summary', 'No summary available')
        link = feed_data.get('link', '')
        
        # Get scraped data
        scraped = scraped_data.get('scraped', {})
        iocs = scraped.get('iocs', {})
        
        report_id = hashlib.md5(str(feed_data).encode()).hexdigest()[:8].upper()
        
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
║                 🛡️ THREAT INTELLIGENCE FEED REPORT 🛡️                       ║
╚══════════════════════════════════════════════════════════════════════════════╝

╔══════════════════════════════════════════════════════════════════════════════╗
║                           FEED REPORT                                       ║
║                        {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}                              ║
╚══════════════════════════════════════════════════════════════════════════════╝

┌─────────────────────────────────────────────────────────────────────────────┐
│ TITLE: {title[:70]} │
├─────────────────────────────────────────────────────────────────────────────┤
│ SOURCE: {source}                                                             │
│ CATEGORY: {category}                                                         │
│ PUBLISHED: {published}                                                      │
│ REPORT ID: {report_id}                                                      │
└─────────────────────────────────────────────────────────────────────────────┘

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📝 EXECUTIVE SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

This report provides a comprehensive analysis of the threat intelligence feed:
"{title}"

• Source: {source}
• Published: {published}
• Category: {category}
• Word Count: {scraped.get('word_count', 0)} words
• Estimated Reading Time: {scraped.get('reading_time', 1)} minutes

"""
        
        # Add scraped content
        if scraped.get('success'):
            report += f"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📄 FULL CONTENT (Scraped from Source)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{scraped.get('full_content', 'No content extracted')[:5000]}

"""
            
            # Add headings
            if scraped.get('headings'):
                report += """
📑 KEY HEADINGS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"""
                for heading in scraped['headings'][:10]:
                    report += f"  • {heading}\n"
                report += "\n"
        
        # Add summary
        report += f"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

{summary}

"""
        
        # IOCs Section
        report += """
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔍 INDICATORS OF COMPROMISE (IoCs) EXTRACTED
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"""
        
        ioc_sections = [
            ('🌐 IP Addresses', iocs.get('ips', [])),
            ('🏷️ Domains', iocs.get('domains', [])),
            ('🔗 URLs', iocs.get('urls', [])),
            ('🔑 File Hashes', iocs.get('hashes', [])),
            ('📧 Emails', iocs.get('emails', [])),
            ('📌 CVEs', iocs.get('cves', []))
        ]
        
        total_iocs = sum(len(items) for _, items in ioc_sections)
        
        if total_iocs == 0:
            report += "⚠️ No indicators of compromise detected in this feed.\n\n"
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
        
        # MITRE ATT&CK Mapping (if applicable)
        if "ransomware" in title.lower() or "malware" in title.lower() or "backdoor" in title.lower():
            report += """
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 MITRE ATT&CK FRAMEWORK MAPPING
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  • TA0001 - Initial Access: Exploit Public-Facing Application
  • TA0002 - Execution: Command-Line Interface
  • TA0003 - Persistence: Registry Run Keys
  • TA0004 - Privilege Escalation: Exploitation for Privilege Escalation
  • TA0005 - Defense Evasion: Masquerading
  • TA0006 - Credential Access: Credential Dumping
  • TA0007 - Discovery: System Information Discovery
  • TA0008 - Lateral Movement: Remote Services
  • TA0009 - Collection: Data from Local System
  • TA0010 - Exfiltration: Exfiltration Over C2 Channel
  • TA0011 - Command & Control: Application Layer Protocol

"""
        
        # Recommendations
        report += """
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 RECOMMENDATIONS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  1. 🔒 Block identified IP addresses and domains at perimeter firewall
  2. 🛡️ Update EDR/AV signatures with extracted hashes
  3. 📧 Review email logs for suspicious patterns
  4. 🔍 Enable enhanced monitoring for related activity
  5. 📊 Update security rules and signatures based on IoCs
  6. 🚨 Share intelligence with security team
  7. 📝 Document findings for future reference

"""
        
        # Source Information
        report += f"""
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 SOURCE INFORMATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  • Report ID: {report_id}
  • Feed Title: {title}
  • Source: {source}
  • Category: {category}
  • Published: {published}
  • Original URL: {link}
  • Report Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}
  • Report Version: 1.0

"""
        
        # Links
        if scraped.get('links'):
            report += """
🔗 RELATED LINKS
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

"""
            for link in scraped['links'][:10]:
                report += f"  • {link.get('text', 'Link')}: {link.get('url', '')}\n"
            report += "\n"
        
        # Footer
        report += """
╔══════════════════════════════════════════════════════════════════════════════╗
║                    Defend Core One Threat Intelligence Platform                  ║
║                     © 2026 - All Rights Reserved                            ║
║                                                                              ║
║    This report is for informational purposes only and should be used        ║
║    in conjunction with other security controls and best practices.          ║
╚══════════════════════════════════════════════════════════════════════════════╝
"""
        
        return report
