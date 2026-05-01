import pandas as pd
import json
import asyncio
import os
import sys

# Add project root to PYTHONPATH
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core import database
from datetime import datetime

import warnings
warnings.simplefilter(action='ignore', category=UserWarning)

def clean_field_name(label: str) -> str:
    """Converts a descriptive label into a safe variable name"""
    if "Contact No" in label:
        if "Mobile" in label: return "phone"
        if "Landline" in label: return "landline"
        
    label = label.split('(')[0] # remove brackets like (Scan Copy)
    label = label.replace('*', '').strip().lower()
    label = label.replace(' ', '_').replace('/', '_').replace('-', '_')
    return label

def extract_config(file_path: str):
    df = pd.read_excel(file_path, sheet_name='Sheet1', header=None)
    
    sections = []
    current_section = None
    
    # Simple heuristic to divide sections based on our custom grouping logic
    rules = {
        "Legal Entity*": "Basic Information",
        "Plot No/ Floor/ Bldg Name*": "Address Details",
        "GST Vendor Class* (Ref Note 2 for unregistered Vendor)": "Tax Information",
        "Vendor Name As Per Bank A/C": "Bank Details",
        "Payment Method": "Payment Details",
        "Proof Required for Address(Scan Copy)*": "Documents"
    }
    
    name_overrides = {
        "vendor_name": "vendor_name",
        "legal_entity": "vendor_type",
        "e_mail_id": "email",
        "city": "city",
        "state": "state",
        "pincode": "pincode",
        "pan_no": "pan_number",
        "gst_no": "gstin",
        "gst_vendor_class": "gst_vendor_class",
        "msme_udyam_registration_applicable": "msme_applicable",
        "msme_udyan_registration_no.": "msme_number",
        "msme_udyamregistration_no.": "msme_undertaking_url",
        "ifsc_code_for_neft": "ifsc_code",
        "bank_a_c_no": "account_number",
        "proof_required_for_address": "address_proof_url",
        "proof_required_for_bank_a_c_details": "bank_proof_url"
    }
    
    # Iterate through the first column natively
    raw_labels = df[0].dropna().tolist()
    
    for label in raw_labels:
        # Ignore boilerplate text
        if label.startswith('VENDOR MASTER') or label.startswith('Note') or label.startswith('Place:') \
            or label.startswith('Date:') or label.startswith('Declaration') or label[0].isdigit():
            continue
            
        if "BANK A/C DETAILS*" in label or label.strip() == "Address":
            continue # Native headers that don't have fields
            
        # Determine section transition
        if label in rules:
            current_section = {"section": rules[label], "fields": []}
            sections.append(current_section)
        elif not current_section:
            # Fallback for the top fields
            current_section = {"section": "Basic Information", "fields": []}
            sections.append(current_section)
            
        required = "*" in label
        
        # Detect type natively
        field_type = "text"
        if "E-Mail" in label:
            field_type = "email"
        elif "Scan Copy" in label or "Proof" in label:
            field_type = "file"
        elif "List of values" in str(df[df[0] == label].iloc[0, 4]): # Fallback to check column 4
            field_type = "dropdown"
            
        safe_name = clean_field_name(label)
        safe_name = name_overrides.get(safe_name, safe_name)
        
        # PREVENT DUPLICATES: Check if this name already exists in the current section
        if any(f['name'] == safe_name for f in current_section['fields']):
            continue

        display_label = label.replace('*', '').strip()
        if "(Ref Note" in display_label:
            display_label = display_label.split("(Ref Note")[0].strip()
            
        field_config = {
            "label": display_label,
            "name": safe_name,
            "type": field_type,
            "required": required,
            "enabled": True
        }
        
        # Explicit mandatory override for bank attributes natively
        if safe_name in ["vendor_name_as_per_bank_a_c", "bank_name", "branch_name", "bank_address", "account_number", "ifsc_code"]:
            field_config["required"] = True
        
        # Hydrate options for dropdowns
        if field_type == "dropdown":
            if safe_name == "vendor_type":
                field_config["options"] = ["Registered", "Proprietorship", "Partnership", "Company", "LLP"]
            elif safe_name == "gst_vendor_class":
                field_config["options"] = ["Registered", "Not Registered", "Compounding Scheme", "Special Economic Zone"]
            elif safe_name == "msme_applicable":
                field_config["options"] = ["YES", "NO"]
            else:
                field_config["options"] = ["Option A", "Option B"] # Placeholder
        
        # Apply regex rules internally for standard constraints
        if safe_name == "pan_number":
            field_config["regex"] = "^[A-Z]{5}[0-9]{4}[A-Z]{1}$"
            field_config["note"] = "If vendor has not furnished IT PAN card copy, TDS Income Tax to be deducted @20% as per IT provision U/S 206AA of Income Tax Act."
        elif safe_name == "gstin":
            field_config["regex"] = "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$"
            field_config["depends_on"] = {"field": "gst_vendor_class", "value": "Registered"}
        elif safe_name == "ifsc_code":
            field_config["regex"] = "^[A-Z]{4}0[A-Z0-9]{6}$"
        elif safe_name == "gst_vendor_class":
            field_config["note"] = "In case of GST Unregistered Vendor, declaration needs to be provided by Vendor on Letter Head."
        elif safe_name == "msme_number":
            field_config["depends_on"] = {"field": "msme_applicable", "value": "YES"}
        elif safe_name == "msme_undertaking_url":
            field_config["depends_on"] = {"field": "msme_applicable", "value": "NO"}
            field_config["type"] = "file"
            field_config["required"] = True
            field_config["label"] = "MSME Undertaking Document"
            field_config["note"] = 'Mentioning: "I/we hereby confirm that whenever we are registered under MSMED Act we will ensure to share the registration details with the company."'
            field_config["allowed_types"] = ["pdf", "jpg", "png", "jpeg"]
            field_config["max_size_mb"] = 5
            
        # Apply document configurations explicitly
        if field_type == "file":
            field_config["allowed_types"] = ["pdf", "jpg", "png", "jpeg"]
            field_config["max_size_mb"] = 5
            
            # Map dynamic file rules natively if they resemble GST certificates
            if "gst" in safe_name.lower():
                field_config["depends_on"] = {"field": "gst_vendor_class", "value": "Registered"}
            elif "4) if vendor has gst number then gst certificate including msme" in safe_name.lower() or "cancel cheque" in safe_name.lower():
                # Manually fix specific file naming
                if "cancel" in safe_name.lower():
                    field_config["name"] = "cheque_file_url"
                if "gst" in safe_name.lower():
                    field_config["name"] = "gst_file_url"
                    field_config["depends_on"] = {"field": "gst_vendor_class", "value": "Registered"}
            
        # ────────────────────────────────────────────────────────
        # SPECIAL FIELD OVERRIDES & INJECTIONS
        # ────────────────────────────────────────────────────────
        
        if safe_name == "payment_method":
            field_config["type"] = "dropdown"
            field_config["options"] = ["Bank Transfer (NEFT/RTGS)", "Cheque", "Against Invoice", "Others"]
            
            # Inject credit fields immediately after Payment Method
            current_section["fields"].append(field_config)
            current_section["fields"].append({
                "label": "Approved Credit Limit (In INR)",
                "name": "approved_credit_limit",
                "type": "text",
                "required": False,
                "enabled": True,
                "placeholder": "e.g. 5,00,000"
            })
            current_section["fields"].append({
                "label": "Approved Credit Tenure (In Days)",
                "name": "approved_credit_tenure",
                "type": "text",
                "required": False,
                "enabled": True,
                "placeholder": "e.g. 30"
            })
            continue # Skip default append

        # Check again before final append to catch remapped file fields
        if not any(f['name'] == field_config['name'] for f in current_section['fields']):
            current_section["fields"].append(field_config)
        
        # Sequentially inject explicit file uploads immediately after their text counterparts
        if safe_name == "gstin":
            # Only inject if not already added
            if not any(f['name'] == "gst_file_url" for f in current_section['fields']):
                current_section["fields"].append({
                    "label": "GST Certificate Upload",
                    "name": "gst_file_url",
                    "type": "file",
                    "required": required,
                    "enabled": True,
                    "allowed_types": ["pdf", "jpg", "png", "jpeg"],
                    "max_size_mb": 5,
                    "depends_on": {"field": "gst_vendor_class", "value": "Registered"}
                })
            
        elif safe_name == "state":
            # Inject Country dropdown immediately after State
            if not any(f['name'] == "country" for f in current_section['fields']):
                current_section["fields"].append({
                    "label": "Country",
                    "name": "country",
                    "type": "dropdown",
                    "required": True,
                    "enabled": True,
                    "options": ["India", "Afghanistan", "Åland Islands", "Albania", "Algeria", "American Samoa", "Andorra", "Angola", "Anguilla", "Antarctica", "Antigua and Barbuda", "Argentina", "Armenia", "Aruba", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bermuda", "Bhutan", "Bolivia", "Bosnia and Herzegovina", "Botswana", "Bouvet Island", "Brazil", "British Indian Ocean Territory", "Brunei Darussalam", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Cayman Islands", "Central African Republic", "Chad", "Chile", "China", "Christmas Island", "Cocos (Keeling) Islands", "Colombia", "Comoros", "Congo", "Cook Islands", "Costa Rica", "Côte d'Ivoire", "Croatia", "Cuba", "Curaçao", "Cyprus", "Czechia", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Falkland Islands", "Faroe Islands", "Fiji", "Finland", "France", "French Guiana", "French Polynesia", "French Southern Territories", "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Gibraltar", "Greece", "Greenland", "Grenada", "Guadeloupe", "Guam", "Guatemala", "Guernsey", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Heard Island and McDonald Islands", "Holy See", "Honduras", "Hong Kong", "Hungary", "Iceland", "Indonesia", "Iran", "Iraq", "Ireland", "Isle of Man", "Israel", "Italy", "Jamaica", "Japan", "Jersey", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Korea (the Democratic People's Republic of)", "Korea (the Republic of)", "Kuwait", "Kyrgyzstan", "Lao People's Democratic Republic", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Macao", "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Martinique", "Mauritania", "Mauritius", "Mayotte", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia", "Montenegro", "Montserrat", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands", "New Caledonia", "New Zealand", "Nicaragua", "Niger", "Nigeria", "Niue", "Norfolk Island", "North Macedonia", "Norway", "Oman", "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Pitcairn", "Poland", "Portugal", "Puerto Rico", "Qatar", "Réunion", "Romania", "Russian Federation", "Rwanda", "Saint Barthélemy", "Saint Helena", "Saint Kitts and Nevis", "Saint Lucia", "Saint Martin", "Saint Pierre and Miquelon", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Sint Maarten", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Georgia and the South Sandwich Islands", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Svalbard and Jan Mayen", "Sweden", "Switzerland", "Syrian Arab Republic", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tokelau", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Turks and Caicos Islands", "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States of America", "Uruguay", "Uzbekistan", "Vanuatu", "Venezuela", "Viet Nam", "Virgin Islands (British)", "Virgin Islands (U.S.)", "Wallis and Futuna", "Western Sahara", "Yemen", "Zambia", "Zimbabwe"]
                })
            
        elif safe_name == "pan_number":
            if not any(f['name'] == "pan_file_url" for f in current_section['fields']):
                current_section["fields"].append({
                    "label": "PAN Upload",
                    "name": "pan_file_url",
                    "type": "file",
                    "required": required,
                    "enabled": True,
                    "allowed_types": ["pdf", "jpg", "png", "jpeg"],
                    "max_size_mb": 5
                })
            
        elif safe_name == "msme_number":
            if not any(f['name'] == "msme_certificate_url" for f in current_section['fields']):
                current_section["fields"].append({
                    "label": "MSME/UDYAM Registration Certificate",
                    "name": "msme_certificate_url",
                    "type": "file",
                    "required": True,
                    "enabled": True,
                    "allowed_types": ["pdf", "jpg", "png", "jpeg"],
                    "max_size_mb": 5,
                    "depends_on": {"field": "msme_applicable", "value": "YES"}
                })

        
    return sections

async def seed_form_config():
    await database.connect_to_mongo()
    file_path = "D:\\Projects_Core\\Vendor_Management\\vm_backend\\Copy of Vendor master registration- FY 2026-27.xlsx"
    sections = extract_config(file_path)
    
    payload = {
        "version": 1,
        "is_active": True,
        "sections": sections,
        "updated_at": datetime.utcnow(),
        "updated_by": "system_parser"
    }
    
    # Push to mongo
    await database.db["form_config"].update_many({"is_active": True}, {"$set": {"is_active": False}})
    await database.db["form_config"].insert_one(payload)
    print("Successfully parsed Excel and explicitly seeded 'form_config' via MongoDB.")
    
    await database.close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(seed_form_config())
