import requests
from bs4 import BeautifulSoup
import re
import json
from datetime import datetime
from typing import Dict, List, Optional
import html2text

class ThreatScraper:
    """Advanced threat intelligence scraper with full content extraction"""
    
    @staticmethod
    def scrape_nvd(cve_id: str) -> Dict:
        """Scrape NVD (National Vulnerability Database) for CVE details"""
        url = f"https://nvd.nist.gov/vuln/detail/{cve_id}"
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
            response = requests.get(url, headers=headers, timeout=30)
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')
                
                # Extract description
                desc_elem = soup.find('p', {'data-testid': 'vuln-description'})
                description = desc_elem.text.strip() if desc_elem else "No description available"
                
                # Extract CVSS score
                cvss_elem = soup.find('a', {'data-testid': 'cvss3-link'})
                cvss_score = cvss_elem.text.strip() if cvss_elem else "N/A"
                
                # Extract metrics
                metrics = {}
                metrics_rows = soup.find_all('tr', {'data-testid': 'metric-row'})
                for row in metrics_rows:
                    cells = row.find_all('td')
                    if len(cells) >= 2:
                        key = cells[0].text.strip()
                        value = cells[1].text.strip()
                        metrics[key] = value
                
                # Extract CWE
                cwe_elem = soup.find('a', {'data-testid': 'cwe-link'})
                cwe = cwe_elem.text.strip() if cwe_elem else "N/A"
                
                # Extract references
                refs = []
                ref_elements = soup.find_all('a', {'data-testid': 'reference-link'})
                for ref in ref_elements[:10]:
                    refs.append({
                        'url': ref.get('href', ''),
                        'text': ref.text.strip()
                    })
                
                return {
                    'success': True,
                    'description': description,
                    'cvss_score': cvss_score,
                    'cwe': cwe,
                    'metrics': metrics,
                    'references': refs,
                    'scraped_at': datetime.now().isoformat()
                }
        except Exception as e:
            return {'success': False, 'error': str(e)}
        return {'success': False, 'error': 'Failed to scrape NVD'}
    
    @staticmethod
    def scrape_abuseipdb(ip: str) -> Dict:
        """Scrape AbuseIPDB for IP reputation"""
        url = f"https://www.abuseipdb.com/check/{ip}"
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
            response = requests.get(url, headers=headers, timeout=30)
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')
                
                # Extract abuse score
                score_elem = soup.find('span', class_='abuse-score')
                abuse_score = score_elem.text.strip() if score_elem else "N/A"
                
                # Extract category
                category_elem = soup.find('div', class_='category')
                category = category_elem.text.strip() if category_elem else "N/A"
                
                # Extract reports
                report_elems = soup.find_all('div', class_='report-item')
                reports = []
                for report in report_elems[:5]:
                    reports.append(report.text.strip())
                
                return {
                    'success': True,
                    'abuse_score': abuse_score,
                    'category': category,
                    'reports': reports,
                    'scraped_at': datetime.now().isoformat()
                }
        except Exception as e:
            return {'success': False, 'error': str(e)}
        return {'success': False, 'error': 'Failed to scrape AbuseIPDB'}
    
    @staticmethod
    def scrape_alienvault(otx_id: str) -> Dict:
        """Scrape AlienVault OTX for threat intelligence"""
        url = f"https://otx.alienvault.com/indicator/{otx_id}"
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
            response = requests.get(url, headers=headers, timeout=30)
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')
                
                # Extract title
                title_elem = soup.find('h1', class_='indicator-title')
                title = title_elem.text.strip() if title_elem else "N/A"
                
                # Extract description
                desc_elem = soup.find('div', class_='indicator-description')
                description = desc_elem.text.strip() if desc_elem else "N/A"
                
                # Extract pulse info
                pulse_elems = soup.find_all('div', class_='pulse-item')
                pulses = []
                for pulse in pulse_elems[:5]:
                    pulses.append(pulse.text.strip())
                
                return {
                    'success': True,
                    'title': title,
                    'description': description,
                    'pulses': pulses,
                    'scraped_at': datetime.now().isoformat()
                }
        except Exception as e:
            return {'success': False, 'error': str(e)}
        return {'success': False, 'error': 'Failed to scrape AlienVault'}
    
    @staticmethod
    def extract_full_content(url: str) -> Dict:
        """Extract full content from any URL"""
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
            }
            response = requests.get(url, headers=headers, timeout=30)
            if response.status_code == 200:
                soup = BeautifulSoup(response.text, 'html.parser')
                
                # Remove script and style
                for element in soup(['script', 'style', 'nav', 'footer', 'header']):
                    element.decompose()
                
                # Extract title
                title = soup.title.string if soup.title else "Unknown"
                
                # Extract main content
                content_parts = []
                for tag in soup.find_all(['p', 'article', 'section', 'div']):
                    text = tag.get_text().strip()
                    if len(text) > 100:  # Filter short text
                        content_parts.append(text)
                
                content = "\n\n".join(content_parts[:20])
                
                # Clean content
                content = re.sub(r'\s+', ' ', content).strip()
                
                # Convert to markdown
                h = html2text.HTML2Text()
                h.ignore_links = False
                h.ignore_images = True
                markdown_content = h.handle(str(soup))
                
                return {
                    'success': True,
                    'title': title,
                    'content': content[:10000],
                    'markdown_content': markdown_content[:10000],
                    'word_count': len(content.split()),
                    'scraped_at': datetime.now().isoformat()
                }
        except Exception as e:
            return {'success': False, 'error': str(e)}
        return {'success': False, 'error': 'Failed to extract content'}
