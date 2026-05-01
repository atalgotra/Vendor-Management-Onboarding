import sys
import os
import json

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from scripts.parse_excel import extract_config

file_path = "D:\\Projects_Core\\Vendor_Management\\vm_backend\\Copy of Vendor master registration- FY 2026-27.xlsx"
sections = extract_config(file_path)

with open("D:\\Projects_Core\\Vendor_Management\\vm_backend\\debug.json", "w") as f:
    json.dump(sections, f, indent=2)

print("Dumped sections to debug.json")
