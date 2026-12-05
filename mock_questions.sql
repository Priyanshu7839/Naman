-- Mock question tree for the WhatsApp helpdesk bot.
-- Safe to run more than once: matching nodes are not inserted again.
-- This script only inserts qa_node rows; it does not add or change users.

BEGIN;

-- Top-level options. Menus have a NULL answer; direct answers are leaves.
INSERT INTO qa_node (parent_id, title, description, answer, position, min_role, status)
SELECT NULL, seed.title, seed.description, seed.answer, seed.position, 1, 'approved'
FROM (VALUES
  ('Leave & time off', 'Leave balances and requests', NULL::text, 1),
  ('Pay & benefits', 'Payslips and benefit information',
    'Mock answer: Payslips are available in the employee portal under Pay.', 2),
  ('IT support', 'Help with devices and accounts', NULL::text, 3),
  ('Office facilities', 'Office hours and facilities',
    'Mock answer: The office is open Monday to Friday, 9:00 AM to 5:00 PM.', 4)
) AS seed(title, description, answer, position)
WHERE NOT EXISTS (
  SELECT 1
  FROM qa_node existing
  WHERE existing.parent_id IS NULL
    AND existing.title = seed.title
);

-- Leave & time off submenu.
INSERT INTO qa_node (parent_id, title, description, answer, position, min_role, status)
SELECT parent.id, seed.title, seed.description, seed.answer, seed.position, 1, 'approved'
FROM qa_node parent
CROSS JOIN (VALUES
  ('Casual leave', 'Short planned absence',
    'Mock answer: Submit a casual leave request in the employee portal at least one day in advance.', 1),
  ('Earned leave', 'Accrued annual leave',
    'Mock answer: Check your earned leave balance in the employee portal. Submit requests for manager approval.', 2),
  ('Sick leave', 'When you are unwell',
    'Mock answer: Notify your manager and record sick leave in the employee portal when you are able.', 3)
) AS seed(title, description, answer, position)
WHERE parent.parent_id IS NULL
  AND parent.title = 'Leave & time off'
  AND NOT EXISTS (
    SELECT 1
    FROM qa_node existing
    WHERE existing.parent_id = parent.id
      AND existing.title = seed.title
  );

-- IT support submenu.
INSERT INTO qa_node (parent_id, title, description, answer, position, min_role, status)
SELECT parent.id, seed.title, seed.description, seed.answer, seed.position, 1, 'approved'
FROM qa_node parent
CROSS JOIN (VALUES
  ('Password reset', 'Reset your work account password',
    'Mock answer: Use the password reset link on the company sign-in page. Contact IT if you cannot verify your account.', 1),
  ('Device issue', 'Laptop or phone problem',
    'Mock answer: Restart the device and note any error message. Then contact the IT helpdesk with your asset number.', 2),
  ('Request software', 'Ask for approved software',
    'Mock answer: Submit a software request to IT with the tool name and the business reason.', 3)
) AS seed(title, description, answer, position)
WHERE parent.parent_id IS NULL
  AND parent.title = 'IT support'
  AND NOT EXISTS (
    SELECT 1
    FROM qa_node existing
    WHERE existing.parent_id = parent.id
      AND existing.title = seed.title
  );

COMMIT;
