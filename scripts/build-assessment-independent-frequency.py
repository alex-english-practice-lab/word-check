"""Extract actual word-form frequencies; never infer a Zipf score from difficulty.

Development only: wordfreq==3.1.1. Derived metadata is CC BY-SA 4.0.
Original editorial questions are separate from this licensed frequency data.
"""
import hashlib
import importlib.metadata
import json
from pathlib import Path
from wordfreq import zipf_frequency

assert importlib.metadata.version('wordfreq') == '3.1.1'
root = Path(__file__).resolve().parent.parent
source = root / 'backend/data/assessment-independent.v1.json'
questions = json.loads(source.read_text(encoding='utf-8'))['questions']
entries = []
for q in questions:
    score = zipf_frequency(q['term'], 'en', wordlist='best')
    assert score > 0, f"No frequency: {q['term']}"
    entries.append({'id': q['id'], 'term': q['term'], 'zipf': score})
output = {
    'version': 'independent-zipf-pilot-1',
    'source': 'wordfreq 3.1.1, English best',
    'sourceUrl': 'https://pypi.org/project/wordfreq/3.1.1/',
    'license': 'CC-BY-SA-4.0',
    'licenseUrl': 'https://creativecommons.org/licenses/by-sa/4.0/',
    'attribution': 'Robyn Speer; SUBTLEX authors Marc Brysbaert et al.; see docs/assessment-data/wordfreq-notice.txt',
    'unit': 'corpus word form, not lemma or word family',
    'modifications': 'Extracted English best Zipf scores for independently authored single-word items; no ranks or family memberships inferred',
    'questionSourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'entries': entries
}
(root / 'backend/data/assessment-independent-frequency.v1.json').write_text(
    json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
for label, low, high in [('high', 5, 20), ('mid', 4, 5), ('low', 3, 4), ('rare', 0, 3)]:
    selected = [q for q, e in zip(questions, entries) if low <= e['zipf'] < high]
    print(label, len(selected), {pos: sum(q['pos'] == pos for q in selected)
          for pos in ['verb', 'adjective', 'abstract-noun']})
