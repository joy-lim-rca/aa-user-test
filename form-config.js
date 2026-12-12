/* Paste the pre-filled link of your NEW Google Form here (11 questions, see README).
   Until then the site shows "Copy my answers" instead of opening the Form. */
const FORM_CONFIG = {
  // From your pre-filled link: https://docs.google.com/forms/d/e/<FORM_ID>/viewform?usp=pp_url&entry.123=...
  baseUrl: 'https://docs.google.com/forms/d/e/FORM_ID/viewform',
  // entry IDs, in the same order as the 11 questions in the Form
  entries: [
    'entry.1000000001', // 1  Participant ID · timestamp · device · language
    'entry.1000000002', // 2  Drive frequency
    'entry.1000000003', // 3  Ever had a car breakdown
    'entry.1000000004', // 4  Age range
    'entry.1000000005', // 5  F1 · Adaptive reporting
    'entry.1000000006', // 6  F2 · Mutual understanding
    'entry.1000000007', // 7  F3 · Give waiting back
    'entry.1000000008', // 8  F4 · Shared care
    'entry.1000000009', // 9  F5 · Dual-clock + transparent status
    'entry.1000000010', // 10 One thing to change (optional)
    'entry.1000000011', // 11 Meta (scenario opens · sheet lowered · total minutes)
  ],
};
