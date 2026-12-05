-- Import the 21 mock services and their 69 leaf prompts from frontend/src/services.js.
-- Safe to re-run: existing root titles and their leaf titles are not duplicated.
-- Long WhatsApp labels are shortened to qa_node.title's 24-character limit;
-- the original wording is retained in description/prompt.
BEGIN;

WITH service_seed (source_name, title, description, prompt, display_order) AS (
VALUES
  ('Report Missing', 'Report Missing', 'Report a missing pensioner or family member for staff review.', 'Report a missing pensioner or family member for staff review.', 1),
  ('Report Conviction', 'Report Conviction', 'Submit a conviction-related report for authorised review.', 'Submit a conviction-related report for authorised review.', 2),
  ('Start Family Pension / Report Death', 'Family Pension / Death', 'Start Family Pension / Report Death', 'Notify the team of a death and request guidance on family pension.', 3),
  ('Payment of LTA', 'Payment of LTA', 'Raise an enquiry about an LTA payment.', 'Raise an enquiry about an LTA payment.', 4),
  ('Update Aadhaar', 'Update Aadhaar', 'Aadhaar-linked details', 'Request assistance to update Aadhaar-linked details through an approved process.', 5),
  ('Update Mobile', 'Update Mobile', 'Request a mobile-number change for the pension record.', 'Request a mobile-number change for the pension record.', 6),
  ('Know Your SPARSH PPO and Identification Status', 'SPARSH PPO / ID Status', 'Know Your SPARSH PPO and Identification Status', 'Ask for help locating a SPARSH PPO reference or identification status.', 7),
  ('View Pensioner Profile', 'View Pensioner Profile', 'Ask how to access or review the pensioner profile.', 'Ask how to access or review the pensioner profile.', 8),
  ('Update Pensioner Profile', 'Update Pensioner Profile', 'Request a correction to pensioner profile information.', 'Request a correction to pensioner profile information.', 9),
  ('Update Family/Dependent Details', 'Update Family Details', 'Update Family/Dependent Details', 'Request a change to family or dependent information.', 10),
  ('Track Service Request', 'Track Service Request', 'Check the current status of a submitted service request.', 'Check the current status of a submitted service request.', 11),
  ('Track Grievance', 'Track Grievance', 'Check the current status of a grievance.', 'Check the current status of a grievance.', 12),
  ('Track Migration Status', 'Track Migration Status', 'Ask about migration or onboarding status.', 'Ask about migration or onboarding status.', 13),
  ('View Entitlements', 'View Entitlements', 'Ask which entitlements are shown for a pensioner.', 'Ask which entitlements are shown for a pensioner.', 14),
  ('Pension Slips', 'Pension Slips', 'Request help locating or understanding pension slips.', 'Request help locating or understanding pension slips.', 15),
  ('Income Tax', 'Income Tax', 'Raise an income-tax or deduction enquiry related to pension.', 'Raise an income-tax or deduction enquiry related to pension.', 16),
  ('Raise Grievance', 'Raise Grievance', 'Submit a new grievance for the designated team.', 'Submit a new grievance for the designated team.', 17),
  ('Escalate Grievance', 'Escalate Grievance', 'Escalate an unresolved grievance with its existing reference.', 'Escalate an unresolved grievance with its existing reference.', 18),
  ('Digital Life Certificate', 'Digital Life Certificate', 'Request guidance or assistance with digital life certificate submission.', 'Request guidance or assistance with digital life certificate submission.', 19),
  ('Manual Life Certificate', 'Manual Life Certificate', 'Request guidance or assistance with manual life certificate submission.', 'Request guidance or assistance with manual life certificate submission.', 20),
  ('Declarations', 'Declarations', 'Ask about or submit a pension-related declaration for review.', 'Ask about or submit a pension-related declaration for review.', 21)
), root_start AS (
  SELECT COALESCE(MAX(position), 0)::int AS position
    FROM qa_node
   WHERE parent_id IS NULL
), inserted_roots AS (
  INSERT INTO qa_node (parent_id, title, description, answer, prompt, position, min_role, status)
  SELECT NULL, s.title, s.description, NULL, s.prompt,
         root_start.position + s.display_order, 1, 'approved'
    FROM service_seed s
    CROSS JOIN root_start
   WHERE NOT EXISTS (
     SELECT 1 FROM qa_node existing
      WHERE existing.parent_id IS NULL AND existing.title = s.title
   )
  RETURNING id, title
), all_roots AS (
  SELECT id, title FROM inserted_roots
  UNION ALL
  SELECT existing.id, existing.title
    FROM qa_node existing
    JOIN service_seed s ON s.title = existing.title
   WHERE existing.parent_id IS NULL
), leaf_seed (service_title, title, description, prompt, position) AS (
VALUES
  ('Report Missing', 'Person reported missing', NULL, 'Please provide: Person reported missing.', 1),
  ('Report Missing', 'Relationship to member', NULL, 'Please provide: Relationship to member.', 2),
  ('Report Missing', 'Date last seen', NULL, 'Please provide: Date last seen.', 3),
  ('Report Missing', 'Last known location', NULL, 'Please provide: Last known location.', 4),
  ('Report Missing', 'Police report ref', 'Police report reference, if available', 'Please provide: Police report reference, if available.', 5),
  ('Report Conviction', 'Person concerned', NULL, 'Please provide: Person concerned.', 1),
  ('Report Conviction', 'Relationship to member', NULL, 'Please provide: Relationship to member.', 2),
  ('Report Conviction', 'Date of order or event', NULL, 'Please provide: Date of order or event.', 3),
  ('Report Conviction', 'Reference or case number', NULL, 'Please provide: Reference or case number.', 4),
  ('Report Conviction', 'Summary for review', NULL, 'Please provide: Summary for review.', 5),
  ('Family Pension / Death', 'Name of deceased member', NULL, 'Please provide: Name of deceased member.', 1),
  ('Family Pension / Death', 'Date of death', NULL, 'Please provide: Date of death.', 2),
  ('Family Pension / Death', 'Applicant name', NULL, 'Please provide: Applicant name.', 3),
  ('Family Pension / Death', 'Applicant relationship', NULL, 'Please provide: Applicant relationship.', 4),
  ('Family Pension / Death', 'Pension/PPO reference', 'Existing pension or PPO reference', 'Please provide: Existing pension or PPO reference.', 5),
  ('Payment of LTA', 'Claim/reference no.', 'Claim or reference number', 'Please provide: Claim or reference number.', 1),
  ('Payment of LTA', 'Period concerned', NULL, 'Please provide: Period concerned.', 2),
  ('Payment of LTA', 'Payment issue', NULL, 'Please provide: Payment issue.', 3),
  ('Payment of LTA', 'Amount, if known', NULL, 'Please provide: Amount, if known.', 4),
  ('Update Aadhaar', 'What needs updating', NULL, 'Please provide: What needs updating.', 1),
  ('Update Aadhaar', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 2),
  ('Update Aadhaar', 'Preferred contact number', NULL, 'Please provide: Preferred contact number.', 3),
  ('Update Mobile', 'Current mobile number', 'Current registered mobile, if accessible', 'Please provide: Current registered mobile, if accessible.', 1),
  ('Update Mobile', 'New mobile number', NULL, 'Please provide: New mobile number.', 2),
  ('Update Mobile', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 3),
  ('SPARSH PPO / ID Status', 'Pensioner name', NULL, 'Please provide: Pensioner name.', 1),
  ('SPARSH PPO / ID Status', 'Pension/service ref', 'Pension or service reference', 'Please provide: Pension or service reference.', 2),
  ('SPARSH PPO / ID Status', 'Information requested', NULL, 'Please provide: Information requested.', 3),
  ('View Pensioner Profile', 'Pensioner name', NULL, 'Please provide: Pensioner name.', 1),
  ('View Pensioner Profile', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 2),
  ('View Pensioner Profile', 'Requested profile info', 'Profile information requested', 'Please provide: Profile information requested.', 3),
  ('Update Pensioner Profile', 'Field to update', NULL, 'Please provide: Field to update.', 1),
  ('Update Pensioner Profile', 'Current value', 'Current value, if safe to share', 'Please provide: Current value, if safe to share.', 2),
  ('Update Pensioner Profile', 'Requested change', NULL, 'Please provide: Requested change.', 3),
  ('Update Pensioner Profile', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 4),
  ('Update Family Details', 'Dependent name', NULL, 'Please provide: Dependent name.', 1),
  ('Update Family Details', 'Relationship', NULL, 'Please provide: Relationship.', 2),
  ('Update Family Details', 'Change requested', NULL, 'Please provide: Change requested.', 3),
  ('Update Family Details', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 4),
  ('Track Service Request', 'Service request ref', 'Service request reference', 'Please provide: Service request reference.', 1),
  ('Track Service Request', 'Original request type', NULL, 'Please provide: Original request type.', 2),
  ('Track Grievance', 'Grievance reference', NULL, 'Please provide: Grievance reference.', 1),
  ('Track Grievance', 'Date submitted, if known', NULL, 'Please provide: Date submitted, if known.', 2),
  ('Track Migration Status', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 1),
  ('Track Migration Status', 'Previous system/office', 'Previous system or office, if known', 'Please provide: Previous system or office, if known.', 2),
  ('View Entitlements', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 1),
  ('View Entitlements', 'Entitlement query', 'Entitlement being queried', 'Please provide: Entitlement being queried.', 2),
  ('Pension Slips', 'Month and year', NULL, 'Please provide: Month and year.', 1),
  ('Pension Slips', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 2),
  ('Pension Slips', 'Specific question', NULL, 'Please provide: Specific question.', 3),
  ('Income Tax', 'Financial year', NULL, 'Please provide: Financial year.', 1),
  ('Income Tax', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 2),
  ('Income Tax', 'Tax/deduction question', 'Tax or deduction question', 'Please provide: Tax or deduction question.', 3),
  ('Raise Grievance', 'Subject', NULL, 'Please provide: Subject.', 1),
  ('Raise Grievance', 'What happened', NULL, 'Please provide: What happened.', 2),
  ('Raise Grievance', 'When it happened', NULL, 'Please provide: When it happened.', 3),
  ('Raise Grievance', 'Desired resolution', NULL, 'Please provide: Desired resolution.', 4),
  ('Escalate Grievance', 'Grievance reference', 'Original grievance reference', 'Please provide: Original grievance reference.', 1),
  ('Escalate Grievance', 'Reason for escalation', NULL, 'Please provide: Reason for escalation.', 2),
  ('Escalate Grievance', 'Previous response', 'Previous response or follow-up', 'Please provide: Previous response or follow-up.', 3),
  ('Digital Life Certificate', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 1),
  ('Digital Life Certificate', 'Submission issue', NULL, 'Please provide: Submission issue.', 2),
  ('Digital Life Certificate', 'Date attempted, if any', NULL, 'Please provide: Date attempted, if any.', 3),
  ('Manual Life Certificate', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 1),
  ('Manual Life Certificate', 'Submission location', 'Submission location or method', 'Please provide: Submission location or method.', 2),
  ('Manual Life Certificate', 'Issue encountered', NULL, 'Please provide: Issue encountered.', 3),
  ('Declarations', 'Declaration type', NULL, 'Please provide: Declaration type.', 1),
  ('Declarations', 'Pension or PPO reference', NULL, 'Please provide: Pension or PPO reference.', 2),
  ('Declarations', 'Reason for submission', NULL, 'Please provide: Reason for submission.', 3)
)
INSERT INTO qa_node (parent_id, title, description, answer, prompt, position, min_role, status)
SELECT root.id, leaf.title, leaf.description, NULL, leaf.prompt,
       leaf.position, 1, 'approved'
  FROM all_roots root
  JOIN leaf_seed leaf ON leaf.service_title = root.title
 WHERE NOT EXISTS (
   SELECT 1 FROM qa_node existing_leaf
    WHERE existing_leaf.parent_id = root.id AND existing_leaf.title = leaf.title
 );

COMMIT;
