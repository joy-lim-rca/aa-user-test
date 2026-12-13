/**
 * Creates the Google Form for the Living Care Case user test (11 questions, in order),
 * links it to a new Google Sheet, and prints a pre-filled link (1…11) for form-config.js.
 *
 * How to use:
 * 1. Go to https://script.google.com → New project.
 * 2. Delete what's there, paste this whole file, press Save.
 * 3. Choose the function "createForm" and press Run. Allow the permissions it asks for.
 * 4. Open "Execution log": copy the line that starts with "PRE-FILLED LINK" and send it to Claude.
 */
function createForm() {
  const titles = [
    'Participant ID · timestamp · device · language',
    'Drive frequency',
    'Ever had a car breakdown',
    'Age range',
    'F1 · Adaptive reporting',
    'F2 · Mutual understanding',
    'F3 · Give waiting back',
    'F4 · Shared care',
    'F5 · Dual-clock + transparent status',
    'One thing to change',
    'Meta (scenario opens · sheet lowered · total minutes)',
  ];
  const PARAGRAPH = 9; // 0-based index of "One thing to change"

  const form = FormApp.create('Living Care Case – user test results');
  form.setDescription('Filled in automatically by the test website. Participants only need to press Submit.');
  form.setCollectEmail(false);
  form.setProgressBar(false);
  form.setConfirmationMessage('Thank you! Your answers have been sent. You can close this page.');

  const items = titles.map((t, i) => (i === PARAGRAPH ? form.addParagraphTextItem() : form.addTextItem()).setTitle(t));

  const sheet = SpreadsheetApp.create('Living Care Case – user test responses');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  const response = form.createResponse();
  items.forEach((item, i) => response.withItemResponse(item.createResponse(String(i + 1))));

  Logger.log('PRE-FILLED LINK: ' + response.toPrefilledUrl());
  Logger.log('Edit the form: ' + form.getEditUrl());
  Logger.log('Response sheet: ' + sheet.getUrl());
}
