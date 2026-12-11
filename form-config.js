/* Google Form that receives the results (from the pre-filled link, values 1…21). */
const FORM_CONFIG = {
  baseUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSfhRvmPnsVtuhwkKckkjmYpyFAnhGMAEvnMMwU8KS6qxJ7i6Q/viewform',
  // entry IDs, in the same order as the 21 questions in the Form
  entries: [
    'entry.575348913', // 1  Participant ID · timestamp · device · language
    'entry.489863058', // 2  Drive frequency
    'entry.299864858', // 3  Broken down before (+ cover)
    'entry.997819506', // 4  Age range
    'entry.873404064', // 5  H1 report time
    'entry.227187224', // 6  H1 effort (1–5)
    'entry.6634791', // 7  H1 added details during report
    'entry.1123976391', // 8  H1 added details while waiting
    'entry.617801816', // 9  H1 expected arrival if details added
    'entry.1808082697', // 10 H2 location fixed
    'entry.1309028016', // 11 H2 noticed something wrong
    'entry.568680980', // 12 Scenario opened
    'entry.1348091828', // 13 H3 slot chosen
    'entry.1837867592', // 14 H3 seconds to decide
    'entry.1544296771', // 15 H3 confidence (1–5)
    'entry.1363311605', // 16 H4 waiting: what they would do
    'entry.1648649219', // 17 H4 moved: reason chosen
    'entry.1368941911', // 18 H4 moved: what they would do
    'entry.744790971', // 19 H4 moved: acceptable (1–5)
    'entry.1340382553', // 20 One thing to change
    'entry.550600958', // 21 Question sheet lowered
  ],
};
