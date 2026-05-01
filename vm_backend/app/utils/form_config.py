VENDOR_FORM_CONFIG = [
    {
        "section": "Basic Information",
        "fields": [
            {
                "label": "Vendor Name",
                "name": "vendor_name",
                "type": "text",
                "required": True,
                "placeholder": "Enter legally registered name"
            },
            {
                "label": "Vendor Type",
                "name": "vendor_type",
                "type": "dropdown",
                "options": ["individual", "company"],
                "required": True
            },
            {
                "label": "Contact Person",
                "name": "contact_person",
                "type": "text",
                "required": False
            },
            {
                "label": "Email Address",
                "name": "email",
                "type": "email",
                "required": True
            },
            {
                "label": "Phone Number",
                "name": "phone",
                "type": "text",
                "required": True
            }
        ]
    },
    {
        "section": "Address Details",
        "fields": [
            {
                "label": "Address Line",
                "name": "address_line",
                "type": "text",
                "required": False
            },
            {
                "label": "City",
                "name": "city",
                "type": "text",
                "required": False
            },
            {
                "label": "State",
                "name": "state",
                "type": "text",
                "required": False
            },
            {
                "label": "Pincode",
                "name": "pincode",
                "type": "text",
                "required": False
            }
        ]
    },
    {
        "section": "Tax Information",
        "fields": [
            {
                "label": "PAN Number",
                "name": "pan_number",
                "type": "text",
                "required": True,
                "regex": "^[A-Z]{5}[0-9]{4}[A-Z]{1}$"
            },
            {
                "label": "GSTIN (If registered)",
                "name": "gstin",
                "type": "text",
                "required": False,
                "regex": "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$"
            }
        ]
    },
    {
        "section": "Bank Details",
        "fields": [
            {
                "label": "Account Holder Name",
                "name": "account_holder_name",
                "type": "text",
                "required": False
            },
            {
                "label": "Account Number",
                "name": "account_number",
                "type": "text",
                "required": True
            },
            {
                "label": "IFSC Code",
                "name": "ifsc_code",
                "type": "text",
                "required": True,
                "regex": "^[A-Z]{4}0[A-Z0-9]{6}$"
            },
            {
                "label": "Bank Name",
                "name": "bank_name",
                "type": "text",
                "required": False
            },
            {
                "label": "Branch Name",
                "name": "branch_name",
                "type": "text",
                "required": False
            }
        ]
    },
    {
        "section": "Documents",
        "fields": [
            {
                "label": "PAN Document",
                "name": "pan_file_url",
                "type": "file",
                "required": False
            },
            {
                "label": "GST Certificate",
                "name": "gst_file_url",
                "type": "file",
                "required": False
            },
            {
                "label": "Cancelled Cheque",
                "name": "cheque_file_url",
                "type": "file",
                "required": False
            }
        ]
    }
]

def get_form_config():
    """Returns the rigid mapping representation dictated by the Excel matrix rules"""
    return VENDOR_FORM_CONFIG
