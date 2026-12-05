import csv
import re
import sys

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@(testmail\.io|example\.com)$')
PHONE_REGEX = re.compile(r'^\+[1-9]\d{7,14}$')
VALID_COUNTRIES = {'vn', 'us', 'mm'}

seen_emails = set()
errors = []

with open('data/medusa_synthetic_customers_1k.csv', 'r', encoding='utf-8') as f:
    reader = csv.DictReader(f)
    rows = list(reader)

if len(rows) < 1000:
    errors.append(f"Row count {len(rows)} is below 1000.")

for i, row in enumerate(rows, start=2):
    if not EMAIL_REGEX.match(row['email']):
        errors.append(f"Row {i}: Non-compliant or invalid email {row['email']}")
    if row['email'] in seen_emails:
        errors.append(f"Row {i}: Duplicate email {row['email']}")
    seen_emails.add(row['email'])

    if not PHONE_REGEX.match(row['phone']):
        errors.append(f"Row {i}: Invalid E.164 phone {row['phone']}")
    if row['country_code'] not in VALID_COUNTRIES:
        errors.append(f"Row {i}: Invalid country code {row['country_code']}")
    if not row['address_1'].strip():
        errors.append(f"Row {i}: Empty address_1")

if errors:
    for err in errors[:10]:
        print("ERROR:", err)
    sys.exit(1)

print(f"PASS: All {len(rows)} rows validated with 0 PII leaks.")
sys.exit(0)