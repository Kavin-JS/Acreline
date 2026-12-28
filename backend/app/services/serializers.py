from ..models import Application, Document, User

STATUS_GUIDE_USER = "APPROVED_FOR_NEXT_STAGE"


def f(x):
    return float(x) if x is not None else None


def iso(d):
    return d.isoformat() if d else None


def user_out(u: User):
    return {"id": str(u.id), "full_name": u.full_name, "email": u.email, "phone": u.phone, "role": u.role,
            "email_verified": u.email_verified, "is_active": u.is_active, "created_at": iso(u.created_at)}


def doc_out(d: Document):
    return {"id": str(d.id), "document_type": d.document_type, "filename": d.original_filename,
            "mime_type": d.mime_type, "size": d.file_size_bytes, "verification_status": d.verification_status,
            "uploaded_at": iso(d.uploaded_at)}


def property_out(p):
    return {"state": p.state, "district": p.district, "taluk": p.taluk, "village": p.village, "pincode": p.pincode,
            "landmark": p.landmark, "survey_number": p.survey_number, "subdivision_number": p.subdivision_number,
            "land_area": f(p.land_area), "area_unit": p.area_unit, "area_sqft": f(p.area_sqft),
            "land_type": p.land_type, "ownership_type": p.ownership_type, "owner_count": p.owner_count,
            "owners": p.owners or [], "road_access": p.road_access, "water_availability": p.water_availability,
            "electricity_availability": p.electricity_availability,
            "estimated_market_value": f(p.estimated_market_value),
            "has_existing_mortgage": p.has_existing_mortgage, "has_legal_dispute": p.has_legal_dispute}


def sale_out(s):
    if not s:
        return None
    return {k: (f(v) if k == "expected_selling_price" else v) for k, v in {
        "expected_selling_price": s.expected_selling_price, "price_negotiable": s.price_negotiable,
        "ownership_document_available": s.ownership_document_available, "patta_available": s.patta_available,
        "chitta_available": s.chitta_available, "title_deed_available": s.title_deed_available,
        "encumbrance_certificate_available": s.encumbrance_certificate_available,
        "additional_information": s.additional_information}.items()}


def loan_out(l):
    if not l:
        return None
    return {"funding_route": l.funding_route, "required_loan_amount": f(l.required_loan_amount),
            "loan_purpose": l.loan_purpose, "preferred_tenure_months": l.preferred_tenure_months,
            "occupation": l.occupation, "monthly_income_range": l.monthly_income_range,
            "existing_loan_details": l.existing_loan_details,
            "ownership_document_available": l.ownership_document_available,
            "additional_information": l.additional_information}


def summary_out(a: Application, with_user: bool = False):
    amount = f(a.sale.expected_selling_price) if a.sale else f(a.loan.required_loan_amount) if a.loan else None
    d = {"id": str(a.id), "application_number": a.application_number, "application_type": a.application_type,
         "status": a.status, "submitted_at": iso(a.submitted_at), "updated_at": iso(a.updated_at),
         "state": a.property.state, "district": a.property.district, "village": a.property.village,
         "land_area": f(a.property.land_area), "area_unit": a.property.area_unit, "amount": amount,
         "has_existing_mortgage": a.property.has_existing_mortgage, "has_legal_dispute": a.property.has_legal_dispute}
    if with_user:
        d["user"] = {"id": str(a.user.id), "full_name": a.user.full_name, "phone": a.user.phone,
                     "email": a.user.email}
    return d


def detail_out(a: Application, admin: bool = False):
    d = summary_out(a, with_user=admin)
    d.update({"property": property_out(a.property), "sale": sale_out(a.sale), "loan": loan_out(a.loan),
              "documents": [doc_out(x) for x in a.documents],
              "history": [{"old_status": h.old_status, "new_status": h.new_status, "remarks": h.remarks,
                           "changed_at": iso(h.changed_at)} for h in a.history]})
    if admin:
        d["external_sharing_consent_at"] = iso(a.external_sharing_consent_at)
        d["notes"] = [{"id": str(n.id), "note": n.note, "created_at": iso(n.created_at)} for n in a.notes]
        d["contacts"] = [{"id": str(c.id), "contact_method": c.contact_method, "summary": c.summary,
                          "contacted_at": iso(c.contacted_at)} for c in a.contacts]
        d["follow_ups"] = [{"id": str(x.id), "reminder_at": iso(x.reminder_at), "description": x.description,
                            "completed_at": iso(x.completed_at)} for x in a.follow_ups]
        d["referrals"] = [{"id": str(r.id), "referral_type": r.referral_type, "partner_name": r.partner_name,
                           "partner_contact": r.partner_contact, "referral_status": r.referral_status,
                           "notes": r.notes, "consent_recorded_at": iso(r.consent_recorded_at)}
                          for r in a.referrals]
    return d
