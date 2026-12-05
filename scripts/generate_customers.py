import csv
import json
import os
import random
from faker import Faker

fake = Faker(['en_US', 'vi_VN'])
Faker.seed(42)
random.seed(42)

os.makedirs('data', exist_ok=True)

DOMAINS = ['testmail.io', 'example.com']
COUNTRIES = ['vn', 'us', 'mm']
records = []

for idx in range(1, 1001):
    is_boundary = idx > 950  # 5% cuối (50 bản ghi) là dữ liệu biên (edge cases)
    country = random.choice(COUNTRIES)
    first = fake.first_name()
    last = fake.last_name()

    if is_boundary:
        first = f"{first}-Nguyễn'Äö"
        address = f"Boundary Max Length Street Block {idx} " + ("X" * 85)
        postal = "99999-9999"
    else:
        address = fake.street_address().replace('\n', ' ')
        postal = str(random.randint(10000, 99999))

    phone_prefix = {'vn': '+849', 'us': '+1202', 'mm': '+959'}[country]
    phone = f"{phone_prefix}{random.randint(10000000, 99999999)}"
    email = f"syn.user.{idx:04d}@{random.choice(DOMAINS)}"

    records.append({
        "customer_id": f"cust_syn_{idx:04d}",
        "first_name": first,
        "last_name": last,
        "email": email,
        "phone": phone,
        "address_1": address,
        "postal_code": postal,
        "country_code": country
    })

# Xuất file CSV
with open('data/medusa_synthetic_customers_1k.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=records[0].keys())
    writer.writeheader()
    writer.writerows(records)

# Xuất file JSON
with open('data/customers_1000.json', 'w', encoding='utf-8') as f:
    json.dump(records, f, ensure_ascii=False, indent=2)

print(f"Successfully generated {len(records)} GDPR-compliant synthetic records.")