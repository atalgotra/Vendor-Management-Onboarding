def clean_field_name(label: str) -> str:
    if "Contact No" in label:
        if "Mobile" in label: return "phone"
        if "Landline" in label: return "landline"
        
    label = label.split('(')[0] # remove brackets like (Scan Copy)
    label = label.replace('*', '').strip().lower()
    label = label.replace(' ', '_').replace('/', '_').replace('-', '_')
    return label

labels = [
    "GST No (if applicable)*",
    "GST Vendor Class* (Ref Note 2 for unregistered Vendor)"
]

for l in labels:
    print(repr(l), "->", repr(clean_field_name(l)))
