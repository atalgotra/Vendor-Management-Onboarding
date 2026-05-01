import pandas as pd
import json

def analyze():
    file_path = "D:\\Projects_Core\\Vendor_Management\\vm_backend\\Copy of Vendor master registration- FY 2026-27.xlsx"
    df = pd.read_excel(file_path, sheet_name='Sheet1', header=None)
    
    # We want to dump exactly what's inside to understand headers structure
    out_path = "D:\\Projects_Core\\Vendor_Management\\vm_backend\\debug.json"
    with open(out_path, "w") as f:
        json.dump(df.fillna("").to_dict(orient="records"), f, indent=2)

if __name__ == "__main__":
    analyze()
