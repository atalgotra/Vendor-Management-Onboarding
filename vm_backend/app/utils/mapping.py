def map_form_to_schema(flat_data: dict) -> dict:
    """
    Translates flat front-end JSON payloads derived from dynamic configuration forms
    into the strict Nested Dictionary our MongoDB/Pydantic schemas expect.
    Even if Finance adds random fields, we catch them cleanly inside an `extra_metadata` bucket natively.
    """
    
    # Static mappings bound to Pydantic definitions predictably
    nested_output = {
        "basic_info": {},
        "address_details": {},
        "tax_info": {},
        "bank_details": {},
        "payment_details": {},
        "documents": {},
        "extra_metadata": {}
    }

    # Core Logic Router mapped to specific keys rigidly
    mapping_rules = {
        "vendor_name": "basic_info",
        "vendor_type": "basic_info",
        "contact_person": "basic_info",
        "email": "basic_info",
        "phone": "basic_info",
        "landline": "basic_info",
        
        "address_line": "address_details",
        "city": "address_details",
        "state": "address_details",
        "pincode": "address_details",
        "country": "address_details",

        
        "gst_vendor_class": "tax_info",
        "pan_number": "tax_info",
        "gstin": "tax_info",
        "msme_applicable": "tax_info",
        "msme_number": "tax_info",
        
        "account_holder_name": "bank_details",
        "account_number": "bank_details",
        "ifsc_code": "bank_details",
        "bank_name": "bank_details",
        "branch_name": "bank_details",
        "bank_verified": "bank_details",
        
        "pan_file_url": "documents",
        "gst_file_url": "documents",
        "cheque_file_url": "documents",
        "address_proof_url": "documents",
        "bank_proof_url": "documents",
        "msme_undertaking_url": "documents",
        "msme_certificate_url": "documents",
        
        "payment_method": "payment_details",
        "approved_credit_limit": "payment_details",
        "approved_credit_tenure": "payment_details"
    }
    
    for key, value in flat_data.items():
        if key in ["status", "_id", "onboarding_token", "token_expiry", "created_at", "updated_at", "created_by", "logs", "updated_by", "rejection_reason"]:
            nested_output[key] = value # Top level pass-through implicitly
        elif key in mapping_rules:
            section = mapping_rules[key]
            # DATA CLEANSING: Never persist ephemeral S3 signatures (?) back into the DB
            final_val = value
            if section == "documents" and isinstance(value, str) and "amazonaws.com" in value:
                final_val = value.split("?")[0]
            
            nested_output[section][key] = final_val
        else:
            # Finance added a custom dynamic field not belonging to Pydantic explicitly
            # Rather than crashing MongoDB, route seamlessly tracking
            nested_output["extra_metadata"][key] = value

    # Purge empty directories completely keeping schemas pristine
    def clean_dict(d):
        return {k: v for k, v in d.items() if v is not None and v != ""}
        
    for k in ["basic_info", "address_details", "tax_info", "bank_details", "payment_details", "documents", "extra_metadata"]:
        nested_output[k] = clean_dict(nested_output[k])

    return nested_output
