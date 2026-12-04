"""Offline, reproducible metadata only. Requires wordfreq==3.1.1.

No translations or frequency ranks are invented. Existing questions are read-only.
The derived frequency file is CC BY-SA 4.0; see docs/assessment-data/.
"""
import hashlib
import importlib.metadata
import json
import pathlib
import re
from wordfreq import zipf_frequency

assert importlib.metadata.version('wordfreq') == '3.1.1'
root = pathlib.Path(__file__).resolve().parent.parent
source = root / 'data/recognition_v3_pilot.json'
questions = json.loads(source.read_text())['questions']
entries = []
excluded = []
for q in questions:
    term = q['prompt_en']
    if not re.fullmatch('[a-z]+', term):
        excluded.append({'id': q['id'], 'reason': 'not-lowercase-single-word'})
        continue
    z = zipf_frequency(term, 'en', wordlist='best')
    if z <= 0:
        excluded.append({'id': q['id'], 'reason': 'no-frequency'})
        continue
    entries.append({'id': q['id'], 'term': term, 'zipf': z})
output = {
    'version': 'daily-zipf-pilot-1', 'source': 'wordfreq 3.1.1, English best',
    'sourceUrl': 'https://github.com/rspeer/wordfreq/tree/v3.1.1',
    'license': 'CC-BY-SA-4.0', 'attribution': 'Robyn Speer; see docs/assessment-data/wordfreq-notice.txt',
    'questionSourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'entries': entries, 'excluded': excluded
}
(root / 'data/assessment-frequency.v1.json').write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n')
print(f'{len(entries)} included, {len(excluded)} excluded')
