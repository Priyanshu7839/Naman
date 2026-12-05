// Draft catalogue transcribed from the supplied service screenshot. Questions are editable prompts, not official requirements.
export const serviceSeed=[
['Report Missing','Report a missing pensioner or family member for staff review.','Records','Person reported missing|Relationship to member|Date last seen|Last known location|Police report reference, if available'],
['Report Conviction','Submit a conviction-related report for authorised review.','Records','Person concerned|Relationship to member|Date of order or event|Reference or case number|Summary for review'],
['Start Family Pension / Report Death','Notify the team of a death and request guidance on family pension.','Pension','Name of deceased member|Date of death|Applicant name|Applicant relationship|Existing pension or PPO reference'],
['Payment of LTA','Raise an enquiry about an LTA payment.','Payments','Claim or reference number|Period concerned|Payment issue|Amount, if known'],
['Update Aadhaar','Request assistance to update Aadhaar-linked details through an approved process.','Records','What needs updating|Pension or PPO reference|Preferred contact number'],
['Update Mobile','Request a mobile-number change for the pension record.','Records','Current registered mobile, if accessible|New mobile number|Pension or PPO reference'],
['Know Your SPARSH PPO and Identification Status','Ask for help locating a SPARSH PPO reference or identification status.','Pension','Pensioner name|Pension or service reference|Information requested'],
['View Pensioner Profile','Ask how to access or review the pensioner profile.','Records','Pensioner name|Pension or PPO reference|Profile information requested'],
['Update Pensioner Profile','Request a correction to pensioner profile information.','Records','Field to update|Current value, if safe to share|Requested change|Pension or PPO reference'],
['Update Family/Dependent Details','Request a change to family or dependent information.','Records','Dependent name|Relationship|Change requested|Pension or PPO reference'],
['Track Service Request','Check the current status of a submitted service request.','Service tracking','Service request reference|Original request type'],
['Track Grievance','Check the current status of a grievance.','Grievances','Grievance reference|Date submitted, if known'],
['Track Migration Status','Ask about migration or onboarding status.','Service tracking','Pension or PPO reference|Previous system or office, if known'],
['View Entitlements','Ask which entitlements are shown for a pensioner.','Pension','Pension or PPO reference|Entitlement being queried'],
['Pension Slips','Request help locating or understanding pension slips.','Pension','Month and year|Pension or PPO reference|Specific question'],
['Income Tax','Raise an income-tax or deduction enquiry related to pension.','Tax','Financial year|Pension or PPO reference|Tax or deduction question'],
['Raise Grievance','Submit a new grievance for the designated team.','Grievances','Subject|What happened|When it happened|Desired resolution'],
['Escalate Grievance','Escalate an unresolved grievance with its existing reference.','Grievances','Original grievance reference|Reason for escalation|Previous response or follow-up'],
['Digital Life Certificate','Request guidance or assistance with digital life certificate submission.','Life certificates','Pension or PPO reference|Submission issue|Date attempted, if any'],
['Manual Life Certificate','Request guidance or assistance with manual life certificate submission.','Life certificates','Pension or PPO reference|Submission location or method|Issue encountered'],
['Declarations','Ask about or submit a pension-related declaration for review.','Records','Declaration type|Pension or PPO reference|Reason for submission']
].map(([name,description,desk,fields],i)=>({id:'S'+String(i+1).padStart(2,'0'),name,description,desk,active:true,fields:fields.split('|').map(label=>({label,required:true}))}));
