import type { CatalogCourse } from './types';

/**
 * Spring 2027 course catalog - GENERATED, do not edit by hand.
 *
 * Regenerate with:
 *   python scripts/build-catalog.py "Courses Offered - Spring 2027.xlsx" --enrolment-list --credits-from <last term> \
 *       --out lib/catalog/spring-2027.ts --export SPRING_2027 --term "Spring 2027"
 *
 * Sources: the registrar's enrolment list for codes and titles, and LUMS
 * Pro Planner (https://lumsproplanner.com, by Muhammad Sohaib Shahzad) for
 * the sections, when and where each meets, and who teaches it. A course on
 * the list alone has no sections here, and one whose credits nobody states
 * has none.
 *
 * Which term gets which catalog is `CATALOGS` in `lib/catalog/search.ts`.
 */
export const SPRING_2027: CatalogCourse[] = [
  // Accounting
  {
    code: 'ACCT 100', title: 'Principles of Financial Accounting', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Zainab Mehmood', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
      { id: 'S2', instructor: 'Mahin Moazzam', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'ACCT 130', title: 'Principles of Management Accounting', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Mahin Moazzam', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'ACCT 220', title: 'Corporate Financial Reporting I', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Muhammad Imran', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'ACCT 250', title: 'Auditing', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Syed Zain Ul Abidin', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
      { id: 'S2', instructor: 'Syed Zain Ul Abidin', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'S3', instructor: 'Syed Zain Ul Abidin', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S4', instructor: 'Muhammad Aleem Zubair', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
      { id: 'S5', instructor: 'Omair Haroon', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'ACCT 320', title: 'Corporate Financial Reporting II', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Samia Ahmed Ali', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S2', instructor: 'Samia Ahmed Ali', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S3', instructor: 'Samia Ahmed Ali', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
      { id: 'S4', instructor: 'Samia Ahmed Ali', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'S5', instructor: 'Mohib Abbas Ali', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'ACCT 331', title: 'Strategic Management Accounting and Control Systems', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Saira Rizwan', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'ACCT 362', title: 'Fraud Examination and Forensic Accounting', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Abdul Rauf', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'ACCT 370', title: 'Applied Taxation', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Nafeh Akbar', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'ACCT 411', title: 'Applied Financial Analysis', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Saira Rizwan', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'ACCT 482', title: 'Governance, Risk and Compliance', credits: 3, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Ali Qamar', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'ACCT D110', title: 'Accounting - I', credits: 1, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Ayesha Bhatti & Samia Ahmed Ali', meets: 'Mon & Wed, 8:30 AM - 10:30 AM' },
      { id: 'S2', instructor: 'Asad Alam & Ayesha Bhatti', meets: 'Mon & Wed, 2:00 PM - 4:00 PM' },
    ],
  },
  {
    code: 'ACCT D120', title: 'Income Tax', credits: 1, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Nafeh Akbar', meets: 'Fri, 9:00 AM - 1:00 PM' },
    ],
  },
  {
    code: 'ACCT D130', title: 'Sales Tax and FED', credits: 1, department: 'Accounting',
    sections: [
      { id: 'S1', instructor: 'Nafeh Akbar', meets: 'Thu, 9:30 AM - 1:30 PM' },
    ],
  },

  // Accounting & Finance
  {
    code: 'ACF 5101', title: 'Financial Management and Accounting', credits: 3, department: 'Accounting & Finance',
    sections: [
      { id: 'S1', instructor: 'Omair Haroon & Syed Mubashir Ali', meets: 'Fri, Sat, Sun, 11:00 AM - 1:00 PM' },
      { id: 'S2', instructor: 'Omair Haroon & Syed Mubashir Ali', meets: 'Fri, Sat, Sun, 2:00 PM - 4:00 PM' },
    ],
  },

  // Artificial Intelligence
  {
    code: 'AI 600', title: 'Deep Learning', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Momin Ayub Uppal', meets: 'Sun, 9:00 AM - 12:00 PM' },
    ],
  },
  {
    code: 'AI 605', title: 'AI, Ethics, and Human Agency', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Mian Muhammad Nauman Faizi', meets: 'Sat, 2:00 PM - 5:00 PM' },
    ],
  },
  {
    code: 'AI 620', title: 'Fundamentals of Data Engineering', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Hassan Mohy-Ud-Din', meets: 'Sat, 9:00 AM - 12:00 PM' },
    ],
  },
  {
    code: 'AI 621', title: 'Agentic AI and LLMOps', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Ali Khawaja', meets: 'Sat, 9:00 AM - 12:00 PM' },
    ],
  },
  {
    code: 'AI 623', title: 'Deep Vision Language Action Models', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Muhammad Tahir', meets: 'Sun, 2:00 PM - 5:00 PM' },
    ],
  },
  {
    code: 'AI 641', title: 'AI for Robotics', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Hassan Jaleel', meets: 'Sat, 2:00 PM - 5:00 PM' },
    ],
  },
  {
    code: 'AI 642', title: 'World Models and Agentic Vision', credits: 3, department: 'Artificial Intelligence',
    sections: [
      { id: 'S1', instructor: 'Murtaza Taj', meets: 'Sat, 2:00 PM - 5:00 PM' },
    ],
  },

  // Anthropology
  {
    code: 'ANTH 100', title: 'Introduction to Cultural Anthropology', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Ghazal Asif', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ANTH 244', title: 'Political Anthropology', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Ghazal Asif', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ANTH 250', title: 'Gender and Power', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Sadaf Ahmad', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ANTH 276', title: 'Anthropology of Social Media', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Rabia Kamal', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ANTH 287', title: 'The Indian Ocean', department: 'Anthropology',
  },
  {
    code: 'ANTH 310', title: 'Classical Anthropological Theory', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Dominic William Esler', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ANTH 320', title: 'Qualitative Research Methods', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Tania Saeed', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ANTH 364', title: 'Agency and Culture', department: 'Anthropology',
  },
  {
    code: 'ANTH 435', title: 'Ethics of Work and Labor', department: 'Anthropology',
  },
  {
    code: 'ANTH 445', title: 'Anthropology of the Police and Policing', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Sadaf Ahmad', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ANTH 482', title: 'Ethnographies of the Past', department: 'Anthropology',
  },
  {
    code: 'ANTH 484', title: 'The Anthropology of the Rural', credits: 4, department: 'Anthropology',
    sections: [
      { id: 'S1', instructor: 'Dominic William Esler', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },

  // Astronomy
  {
    code: 'AST 104', title: 'The Universe Around Us', credits: 3, department: 'Astronomy',
    sections: [
      { id: 'S1', instructor: 'Adil Umar Khawaja', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'AST 302', title: 'Fundamentals of Astronomy - I', credits: 3, department: 'Astronomy',
  },

  // Biology
  {
    code: 'BIO 100', title: 'Biology Laboratory', credits: 1, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Khalida Mazhar & 3 others', meets: 'Mon, 9:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Khalida Mazhar & 3 others', meets: 'Tue, 9:00 AM - 9:50 AM' },
      { id: 'S3', instructor: 'Khalida Mazhar & 3 others', meets: 'Wed, 9:00 AM - 9:50 AM' },
      { id: 'S4', instructor: 'Khalida Mazhar & 3 others', meets: 'Thu, 9:00 AM - 9:50 AM' },
      { id: 'S5', instructor: 'Khalida Mazhar & 3 others', meets: 'Mon, 9:00 AM - 9:50 AM' },
      { id: 'S6', instructor: 'Khalida Mazhar & 3 others', meets: 'Tue, 9:00 AM - 9:50 AM' },
      { id: 'S7', instructor: 'Khalida Mazhar & 3 others', meets: 'Wed, 9:00 AM - 9:50 AM' },
      { id: 'S8', instructor: 'Khalida Mazhar & 3 others', meets: 'Thu, 9:00 AM - 9:50 AM' },
      { id: 'L1', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Mon, 10:00 AM - 12:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Tue, 10:00 AM - 12:50 PM' },
      { id: 'L3', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Wed, 10:00 AM - 12:50 PM' },
      { id: 'L4', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Thu, 10:00 AM - 12:50 PM' },
      { id: 'L5', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Mon, 10:00 AM - 12:50 PM' },
      { id: 'L6', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Tue, 10:00 AM - 12:50 PM' },
      { id: 'L7', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Wed, 10:00 AM - 12:50 PM' },
      { id: 'L8', component: 'Lab', instructor: 'Aishah Bilal & Khalida Mazhar', meets: 'Thu, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'BIO 101', title: 'Introductory Biology', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Amir Faisal & 2 others', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'BIO 212', title: 'Biochemistry', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Eraj Shafiq Khokhar', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'BIO 231', title: 'Computational Biology I', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Laraib Iqbal Malik', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'BIO 314', title: 'Virology and Microbiology', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Shaper Mirza', meets: 'Tue & Thu, 1:00 PM - 2:15 PM' },
    ],
  },
  {
    code: 'BIO 402', title: 'Seminar in Biology II', credits: 1, department: 'Biology',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Khurram Bashir', meets: 'Thu, 10:30 AM - 11:20 AM' },
    ],
  },
  {
    code: 'BIO 415', title: 'Developmental Biology I', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shoaib & Muhammad Tariq', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'BIO 512', title: 'Advance Biochemistry', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Amir Faisal & Muhammad Shoaib', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
    ],
  },
  {
    code: 'BIO 515', title: 'Eukaryotic Development', department: 'Biology',
  },
  {
    code: 'BIO 519', title: 'Immunology', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Shaper Mirza', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'BIO 611', title: 'Cell Signaling', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Amir Faisal & Muhammad Shoaib', meets: 'Tue & Thu, 10:30 AM - 11:45 AM' },
    ],
  },
  {
    code: 'BIO 621', title: 'Genetics and Genomics', credits: 3, department: 'Biology',
    sections: [
      { id: 'S1', instructor: 'Khurram Bashir & 2 others', meets: 'Tue & Thu, 4:30 PM - 5:45 PM' },
    ],
  },

  // Chemical Engineering
  {
    code: 'CHE 200A', title: 'Chemical Engineering Lab I', department: 'Chemical Engineering',
  },
  {
    code: 'CHE 230', title: 'Chemical Engineering Thermodynamics', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Faheem Hassan Akhtar', meets: 'Mon & Wed, 10:30 AM - 11:45 AM' },
    ],
  },
  {
    code: 'CHE 273', title: 'Fluid Mechanics', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Qasim Imtiaz', meets: 'Mon, Wed, Fri, 2:00 PM - 2:50 PM' },
    ],
  },
  {
    code: 'CHE 300B', title: 'Chemical Engineering Lab III', credits: 1, department: 'Chemical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Syed Qamber Ali Zaidi', meets: 'Tue, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'CHE 300C', title: 'Chemical Engineering Lab IV', credits: 1, department: 'Chemical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Hafiz Muhammad Afzal', meets: 'Fri, 9:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'CHE 312', title: 'Fundamentals of Environmental Engineering', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Tauqeer Abbas', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CHE 315', title: 'Chemical Process Simulation', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Asif Nadeem Tabish', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CHE 330', title: 'Math Methods in Chemical Engineering II', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Shahid Usman Bin', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'CHE 360', title: 'Chemical Kinetics and Reaction Engineering', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Ali Rauf', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'CHE 390', title: 'Transport Phenomena', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Qasim Imtiaz', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'CHE 412', title: 'Membrane Science and Engineering', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Faheem Hassan Akhtar', meets: 'Tue & Thu, 9:00 AM - 10:15 AM' },
    ],
  },
  {
    code: 'CHE 413', title: 'Process Optimization', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Shahid Usman Bin', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'CHE 430', title: 'Chemical Process Control', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Qandeel Almas', meets: 'Tue & Thu, 9:00 AM - 10:15 AM' },
    ],
  },
  {
    code: 'CHE 480', title: 'Chemical Process Design II', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Qandeel Almas', meets: 'Mon, 8:00 AM - 8:50 AM' },
      { id: 'L1', component: 'Lab', instructor: 'Qandeel Almas', meets: 'Tue & Thu, 12:30 PM - 3:20 PM' },
    ],
  },
  {
    code: 'CHE 512', title: 'Biochemical Engineering', credits: 3, department: 'Chemical Engineering',
    sections: [
      { id: 'S1', instructor: 'Shahana Khurshid', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },

  // Chemistry
  {
    code: 'CHEM 100', title: 'Experimental Chemistry', credits: 1, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Mon, 9:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Tue, 9:00 AM - 9:50 AM' },
      { id: 'S3', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Wed, 9:00 AM - 9:50 AM' },
      { id: 'S4', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Thu, 9:00 AM - 9:50 AM' },
      { id: 'S5', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Mon, 9:00 AM - 9:50 AM' },
      { id: 'S6', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Tue, 9:00 AM - 9:50 AM' },
      { id: 'S7', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Wed, 9:00 AM - 9:50 AM' },
      { id: 'S8', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Thu, 9:00 AM - 9:50 AM' },
      { id: 'L1', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Mon, 10:00 AM - 12:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Tue, 10:00 AM - 12:50 PM' },
      { id: 'L3', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Wed, 10:00 AM - 12:50 PM' },
      { id: 'L4', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Thu, 10:00 AM - 12:50 PM' },
      { id: 'L5', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Mon, 10:00 AM - 12:50 PM' },
      { id: 'L6', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Tue, 10:00 AM - 12:50 PM' },
      { id: 'L7', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Wed, 10:00 AM - 12:50 PM' },
      { id: 'L8', component: 'Lab', instructor: 'Basit Yameen & Habib-Ur-Rehman', meets: 'Thu, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'CHEM 230', title: 'Organic Chemistry Lab I', credits: 2, department: 'Chemistry',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Irshad Hussain & Muhammad Saeed', meets: 'Fri, 8:00 AM - 1:50 PM' },
    ],
  },
  {
    code: 'CHEM 233', title: 'Molecular Spectroscopy', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Muhammad Saeed', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'CHEM 251', title: 'Biochemistry', department: 'Chemistry',
  },
  {
    code: 'CHEM 311', title: 'Chemical Thermodynamics', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Falak Sher', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'CHEM 313', title: 'Special Topics in Physical Chemistry', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CHEM 320', title: 'Inorganic Chemistry Lab', credits: 2, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Ghayoor Abbas Chotana', meets: 'Fri, 8:00 AM - 8:50 AM' },
      { id: 'L1', component: 'Lab', instructor: 'Ghayoor Abbas Chotana', meets: 'Fri, 9:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'CHEM 334', title: 'Advanced Organic Chemistry', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Rahman Shah Zaib Saleem', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'CHEM 503', title: 'Experimental Methods in Chemical Research', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', meets: 'Thu, 3:30 PM - 4:20 PM' },
      { id: 'L1', component: 'Lab', meets: 'Thu, 8:00 AM - 1:50 PM' },
    ],
  },
  {
    code: 'CHEM 513', title: 'Electrochemical Energy Storage and Conversion', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Ali Rauf', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CHEM 515', title: 'Polymer Science and Technology', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Basit Yameen', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CHEM 522', title: 'Inorganic Materials Chemistry', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CHEM 533', title: 'Organic Spectroscopy', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Rahman Shah Zaib Saleem', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CHEM 712', title: 'Quantum Chemistry and Spectroscopy', credits: 3, department: 'Chemistry',
    sections: [
      { id: 'S1', instructor: 'Habib-Ur-Rehman', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },

  // Communication & Learning
  {
    code: 'CLCA 1213', title: 'Introduction to Global Cinemas', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Zebunnisa Hamid', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'CLCA 2122', title: 'Urdu Afsana', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Ahtisham Ali', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'CLCA 2136', title: 'A Survey of Persian Classics', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Fatima Fayyaz', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'CLCA 2223', title: 'The Art of Television and Web Series', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Raja Mohammad Tabish Habib', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'CLCA 2402', title: 'Book Illustration', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Mahnoor Azeem', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'CLCA 2423', title: 'Classical Sanskrit: Intermediate Level', department: 'Communication & Learning',
  },
  {
    code: 'CLCA 3126', title: 'Faiz Ahmad Faiz: Resistance and Aesthetics', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Nasir Abbas', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'CLCA 3223', title: 'Screenwriting Workshop', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Raja Mohammad Tabish Habib', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'CLCA 3310', title: 'Fiction Writing Workshop', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Bilal Tanweer', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'CLCA 3523', title: 'Advanced Motion Media Techniques (Animation II)', credits: 4, department: 'Communication & Learning',
    sections: [
      { id: 'S1', instructor: 'Muhammad Tayyab Younas', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'CLCA 4422', title: 'After the Page: Urdu Print Histories in the Digital Age', department: 'Communication & Learning',
  },

  // Computer Science
  {
    code: 'CS 100', title: 'Computational Problem Solving', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Malik Jahan Khan & Muhammad Tahir', meets: 'Mon & Wed, 1:00 PM - 1:50 PM' },
      { id: 'L1', component: 'Lab', instructor: 'Malik Jahan Khan & Muhammad Tahir', meets: 'Fri, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'CS 200', title: 'Introduction to Programming', credits: 4, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Abdullah Azhar & 3 others', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'S2', instructor: 'Abdullah Azhar & 3 others', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
      { id: 'L1', component: 'Lab', instructor: 'Abdullah Azhar & 3 others', meets: 'Fri, 8:00 AM - 10:50 AM' },
      { id: 'L2', component: 'Lab', instructor: 'Abdullah Azhar & 3 others', meets: 'Mon, 8:00 AM - 10:50 AM' },
    ],
  },
  {
    code: 'CS 202', title: 'Data Structures', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Maryam Abdul Ghafoor', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CS 2021', title: 'Data Structures with Python', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Aroofa Nasir & 2 others', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'CS 232', title: 'Computational Biology I', department: 'Computer Science',
  },
  {
    code: 'CS 300', title: 'Advanced Programming', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Abdul Rafay & Waqar Ahmad', meets: 'Tue & Thu, 10:00 AM - 11:15 AM' },
      { id: 'S2', instructor: 'Abdul Rafay & Waqar Ahmad', meets: 'Tue & Thu, 11:30 AM - 12:45 PM' },
    ],
  },
  {
    code: 'CS 310', title: 'Algorithms', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Malik Jahan Khan & Maryam Abdul Ghafoor', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Malik Jahan Khan & Maryam Abdul Ghafoor', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'CS 315', title: 'Theory of Automata', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Laraib Iqbal Malik', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'CS 320', title: 'Computer Organization and Assembly Language', department: 'Computer Science',
  },
  {
    code: 'CS 326', title: 'Mind Matters: The Psychology of Intelligence and AI', department: 'Computer Science',
  },
  {
    code: 'CS 331', title: 'Foundations of AI and Machine Learning', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Malik Jahan Khan', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'CS 334', title: 'Principles and Techniques of Data Science', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Aroofa Nasir & Saqib Muhammad Ilyas', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'CS 340', title: 'Databases', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Ali Khawaja', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'CS 342', title: 'Signals and Systems', department: 'Computer Science',
  },
  {
    code: 'CS 344', title: 'Junior Design Studio - Robotics', department: 'Computer Science',
  },
  {
    code: 'CS 345', title: 'Feedback Control Systems', department: 'Computer Science',
  },
  {
    code: 'CS 345L', title: 'Feedback Control Systems Lab', department: 'Computer Science',
  },
  {
    code: 'CS 346', title: 'Microcontroller and Interfacing', department: 'Computer Science',
  },
  {
    code: 'CS 346L', title: 'Microcontroller and Interfacing Lab', department: 'Computer Science',
  },
  {
    code: 'CS 360', title: 'Software Engineering', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Wahid & Suleman Shahid', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S2', instructor: 'Muhammad Wahid & Suleman Shahid', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'CS 382', title: 'Network-Centric Computing', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Basit Shafiq & 2 others', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CS 413', title: 'Teaching CS Beyond the Classroom', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Danyal Haroon', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CS 4304', title: 'Deep Vision Language Action Models', department: 'Computer Science',
  },
  {
    code: 'CS 4306', title: 'Fundamentals of Data Engineering', department: 'Computer Science',
  },
  {
    code: 'CS 4307', title: 'AI for Robotics', department: 'Computer Science',
  },
  {
    code: 'CS 4308', title: 'Graph Machine Learning', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Mudassir Shabbir', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CS 432', title: 'Data Mining Tasks and Techniques', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Asim Karim', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'CS 433', title: 'Speech Processing', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Agha Ali Raza & Sheikh Muhammad Bilal', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CS 437', title: 'Deep Learning', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Murtaza Taj', meets: 'Fri, 9:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'CS 466', title: 'Human-Computer Interaction and Design', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Danyal Haroon & Suleman Shahid', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'CS 473', title: 'Network Security', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Muhammad Fareed Zaffar', meets: 'Fri, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'CS 485', title: 'Hardware Acceleration Using CUDA', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Jahangir Ikram', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'CS 5102', title: 'Algorithms', department: 'Computer Science',
  },
  {
    code: 'CS 525', title: 'Embedded Systems', department: 'Computer Science',
  },
  {
    code: 'CS 5305', title: 'Agentic AI and LLMOps', department: 'Computer Science',
  },
  {
    code: 'CS 5306', title: 'Foundations of AI and Machine Learning', department: 'Computer Science',
  },
  {
    code: 'CS 5308', title: 'Deep Vision Language Action Models', department: 'Computer Science',
  },
  {
    code: 'CS 5317', title: 'Deep Learning', credits: 3, department: 'Computer Science',
  },
  {
    code: 'CS 5318', title: 'Speech Processing', department: 'Computer Science',
  },
  {
    code: 'CS 5319', title: 'Fundamentals of Data Engineering', department: 'Computer Science',
  },
  {
    code: 'CS 5322', title: 'AI for Robotics', department: 'Computer Science',
  },
  {
    code: 'CS 5327', title: 'Graph Machine Learning', department: 'Computer Science',
  },
  {
    code: 'CS 536', title: 'Data Mining Tasks and Techniques', department: 'Computer Science',
  },
  {
    code: 'CS 548', title: 'Convex Optimization', department: 'Computer Science',
  },
  {
    code: 'CS 5606', title: 'Designing Human-Centered AI', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Maryam Mustafa', meets: 'Mon & Wed, 11:30 AM - 12:45 PM' },
    ],
  },
  {
    code: 'CS 5613', title: 'Human-Computer Interaction and Design', department: 'Computer Science',
  },
  {
    code: 'CS 5714', title: 'Network Security', department: 'Computer Science',
  },
  {
    code: 'CS 589', title: 'Recent Developments in Blockchain Technology', department: 'Computer Science',
  },
  {
    code: 'CS 6303', title: 'Topics in Large Language Models: Systems, Applications and Impacts', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Zafar Ayyub Qazi', meets: 'Mon & Wed, 9:00 AM - 10:15 AM' },
    ],
  },
  {
    code: 'CS 666', title: 'Beyond Interfaces: People, Systems, and Intelligence', department: 'Computer Science',
  },
  {
    code: 'CS 677', title: 'Internet of Things', credits: 3, department: 'Computer Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ali Siddiqi & 2 others', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },

  // Data Science
  {
    code: 'DISC 112', title: 'Computer and Problem Solving', credits: 4, department: 'Data Science',
    sections: [
      { id: 'S1', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Mahira Ilyas', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
      { id: 'S3', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S4', instructor: 'Mahira Ilyas', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
      { id: 'S5', instructor: 'Humbal Tariq', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S6', instructor: 'Humbal Tariq', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S7', instructor: 'Humbal Tariq', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
      { id: 'S8', instructor: 'Humbal Tariq', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'L1', component: 'Lab', meets: 'Mon, 2:00 PM - 4:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Mahira Ilyas', meets: 'Wed, 2:30 PM - 5:20 PM' },
      { id: 'L3', component: 'Lab', meets: 'Mon, 2:00 PM - 4:50 PM' },
      { id: 'L4', component: 'Lab', instructor: 'Mahira Ilyas', meets: 'Wed, 2:30 PM - 5:20 PM' },
      { id: 'L5', component: 'Lab', instructor: 'Humbal Tariq', meets: 'Thu, 3:30 PM - 6:20 PM' },
      { id: 'L6', component: 'Lab', instructor: 'Humbal Tariq', meets: 'Thu, 3:30 PM - 6:20 PM' },
      { id: 'L7', component: 'Lab', instructor: 'Humbal Tariq', meets: 'Fri, 9:30 AM - 12:20 PM' },
      { id: 'L8', component: 'Lab', instructor: 'Humbal Tariq', meets: 'Fri, 2:30 PM - 5:20 PM' },
    ],
  },
  {
    code: 'DISC 203', title: 'Probability and Statistics', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Maheen Aamir Syed', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S2', instructor: 'Sana Sami', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'DISC 212', title: 'Introduction to Management Science', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Zaid Saeed Khan', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'S2', instructor: 'Zaid Saeed Khan', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S3', instructor: 'Kamran Rashid', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S4', instructor: 'Kamran Rashid', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'DISC 231', title: 'Operations Management', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Samnan Ali', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S2', instructor: 'Samnan Ali', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
      { id: 'S3', instructor: 'Raja Usman Khalid', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'DISC 320', title: 'Management Inquiry: Research Skills for Business Problems', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Zehra Waheed', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'DISC 321', title: 'Decision Analysis', credits: 4, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Sheikh Attique Ur Rehman', meets: 'Mon & Wed, 9:00 AM - 10:50 AM' },
      { id: 'S2', instructor: 'Sheikh Attique Ur Rehman', meets: 'Tue & Thu, 9:00 AM - 10:50 AM' },
    ],
  },
  {
    code: 'DISC 322', title: 'Optimization Methods in Management Science', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Kamran Rashid', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Kamran Rashid', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'DISC 323', title: 'Decision Behaviour', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Sheikh Attique Ur Rehman', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
      { id: 'S2', instructor: 'Sheikh Attique Ur Rehman', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'DISC 325', title: 'Business Data Management', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Eesha Tariq', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'DISC 326', title: 'Data Science for Decision Making', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Asad Shoaib', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'DISC 327', title: 'Risk Management Process', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Nisar Ur Rehman', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'DISC 333', title: 'Supply Chain and Logistics Management', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Saad Amjad', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'DISC 335', title: 'Transportation and Logistics Management', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Saad Amjad', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'DISC 420', title: 'Business Analytics', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Maheen Aamir Syed', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
      { id: 'S2', instructor: 'Maheen Aamir Syed', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'DISC 472', title: 'Generative AI for Business and Automation', credits: 4, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Adnan Zahid', meets: 'Tue & Thu, 3:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'DISC 8201', title: 'Decision Behaviour', department: 'Data Science',
  },
  {
    code: 'DISC 8603', title: 'Causal Models', credits: 1.5, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ghufran Ahmad', meets: 'Mon, 10:00 AM - 1:00 PM' },
    ],
  },
  {
    code: 'DISC 8604', title: 'Machine Learning Models', credits: 1.5, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ghufran Ahmad', meets: 'Mon, 10:00 AM - 1:00 PM' },
    ],
  },
  {
    code: 'DISC 8607', title: 'Qualitative Research Methods', credits: 3, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Ayesha Masood', meets: 'Fri, 10:00 AM - 1:00 PM' },
    ],
  },
  {
    code: 'DISC D130', title: 'Data Analytics and Visualization', credits: 1, department: 'Data Science',
    sections: [
      { id: 'S1', instructor: 'Maheen Aamir Syed & Zaid Saeed Khan', meets: 'Mon & Wed, 10:30 AM - 12:30 PM' },
    ],
  },

  // Economics
  {
    code: 'ECON 100', title: 'Principles of Economics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Nadia Mukhtar Sayed', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ECON 111', title: 'Principles of Microeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Lyyla Khalid', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
      { id: 'S2', instructor: 'Lyyla Khalid', meets: 'Tue & Thu, 12:00 PM - 1:15 PM' },
      { id: 'S3', instructor: 'Hana Zahir', meets: 'Tue & Thu, 4:30 PM - 5:45 PM' },
      { id: 'S4', instructor: 'Hana Zahir', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'R1', component: 'Recitation', instructor: 'Noor Adnan Qureshi', meets: 'Thu, 9:00 AM - 9:50 AM' },
      { id: 'R2', component: 'Recitation', instructor: 'Noor Adnan Qureshi', meets: 'Thu, 10:00 AM - 10:50 AM' },
      { id: 'R3', component: 'Recitation', instructor: 'Noor Adnan Qureshi', meets: 'Thu, 11:00 AM - 11:50 AM' },
      { id: 'R4', component: 'Recitation', instructor: 'Noor Adnan Qureshi', meets: 'Fri, 8:00 AM - 8:50 AM' },
      { id: 'R5', component: 'Recitation', instructor: 'Noor Adnan Qureshi', meets: 'Fri, 9:00 AM - 9:50 AM' },
      { id: 'R6', component: 'Recitation', instructor: 'Noor Adnan Qureshi', meets: 'Fri, 2:00 PM - 2:50 PM' },
      { id: 'R7', component: 'Recitation', instructor: 'Ayesha Karim Malik', meets: 'Fri, 3:00 PM - 3:50 PM' },
      { id: 'R8', component: 'Recitation', instructor: 'Ayesha Karim Malik', meets: 'Fri, 4:00 PM - 4:50 PM' },
      { id: 'R9', component: 'Recitation', instructor: 'Ayesha Karim Malik', meets: 'Fri, 2:00 PM - 2:50 PM' },
      { id: 'R10', component: 'Recitation', instructor: 'Ayesha Karim Malik', meets: 'Fri, 9:00 AM - 9:50 AM' },
      { id: 'R11', component: 'Recitation', instructor: 'Ayesha Karim Malik', meets: 'Fri, 12:00 PM - 12:50 PM' },
      { id: 'R12', component: 'Recitation', instructor: 'Ayesha Karim Malik', meets: 'Fri, 8:00 AM - 8:50 AM' },
    ],
  },
  {
    code: 'ECON 121', title: 'Principles of Macroeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Xiaolong Hou', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
      { id: 'S2', instructor: 'Xiaolong Hou', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
      { id: 'S3', instructor: 'Antonio Marasco', meets: 'Tue & Thu, 10:00 AM - 11:15 AM' },
      { id: 'S4', instructor: 'Fahd Ali', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
      { id: 'R1', component: 'Recitation', instructor: 'Khadija Aftab', meets: 'Fri, 10:00 AM - 10:50 AM' },
      { id: 'R2', component: 'Recitation', instructor: 'Khadija Aftab', meets: 'Fri, 11:00 AM - 11:50 AM' },
      { id: 'R3', component: 'Recitation', instructor: 'Khadija Aftab', meets: 'Fri, 12:00 PM - 12:50 PM' },
      { id: 'R4', component: 'Recitation', instructor: 'Khadija Aftab', meets: 'Fri, 2:00 PM - 2:50 PM' },
      { id: 'R5', component: 'Recitation', instructor: 'Khadija Aftab', meets: 'Fri, 3:00 PM - 3:50 PM' },
      { id: 'R6', component: 'Recitation', instructor: 'Khadija Aftab', meets: 'Fri, 5:00 PM - 5:50 PM' },
      { id: 'R7', component: 'Recitation', instructor: 'Anum Fatima', meets: 'Wed, 9:00 AM - 9:50 AM' },
      { id: 'R8', component: 'Recitation', instructor: 'Anum Fatima', meets: 'Wed, 10:00 AM - 10:50 AM' },
      { id: 'R9', component: 'Recitation', instructor: 'Anum Fatima', meets: 'Wed, 11:00 AM - 11:50 AM' },
      { id: 'R10', component: 'Recitation', instructor: 'Anum Fatima', meets: 'Fri, 9:00 AM - 9:50 AM' },
      { id: 'R11', component: 'Recitation', instructor: 'Anum Fatima', meets: 'Fri, 10:00 AM - 10:50 AM' },
      { id: 'R12', component: 'Recitation', instructor: 'Anum Fatima', meets: 'Fri, 11:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 202', title: 'Readings in Economics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Khalid Mir', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 211', title: 'Intermediate Microeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Sher Afghan Asad', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Sher Afghan Asad', meets: 'Tue & Thu, 4:30 PM - 6:20 PM' },
      { id: 'S3', instructor: 'Malik Fakhar Ahmed', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ECON 213', title: 'Behavioral Economics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Farah Said', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ECON 221', title: 'Intermediate Macroeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Syed Zahid Ali', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Antonio Marasco', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
      { id: 'S3', instructor: 'Usman Elahi', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 230', title: 'Statistics and Data Analysis', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Sumaya Falak Memon', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Sumaya Falak Memon', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
      { id: 'S3', instructor: 'Osama Khan', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
      { id: 'S4', instructor: 'Osama Khan', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ECON 2301', title: 'Data Analytics Lab I', credits: 2, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Rabia Saeed', meets: 'Fri, 9:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Rabia Saeed', meets: 'Thu, 9:00 AM - 9:50 AM' },
      { id: 'S3', instructor: 'Hamza Sohail', meets: 'Fri, 2:00 PM - 2:50 PM' },
      { id: 'S4', instructor: 'Hamza Sohail', meets: 'Tue, 2:00 PM - 2:50 PM' },
      { id: 'L1', component: 'Lab', instructor: 'Rabia Saeed', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Rabia Saeed', meets: 'Thu, 10:00 AM - 12:50 PM' },
      { id: 'L3', component: 'Lab', instructor: 'Hamza Sohail', meets: 'Fri, 3:00 PM - 5:50 PM' },
      { id: 'L4', component: 'Lab', instructor: 'Hamza Sohail', meets: 'Tue, 3:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'ECON 233', title: 'Introduction to Game Theory', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Faisal Bari', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Faisal Bari', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 261', title: 'Principles of Finance', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Sheraz Latif Malik', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 262', title: 'Mathematical Applications in Economics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Amin Hussain', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ECON 330', title: 'Econometrics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Adeel Tariq', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
      { id: 'S2', instructor: 'Adeel Tariq', meets: 'Tue & Thu, 1:00 PM - 2:50 PM' },
      { id: 'S3', instructor: 'Muhammad Farooq Naseer', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 3301', title: 'Data Analytics Lab II', credits: 2, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Rabia Khan', meets: 'Fri, 9:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Rabia Khan', meets: 'Fri, 2:00 PM - 2:50 PM' },
      { id: 'S3', instructor: 'Yushma Umar', meets: 'Thu, 10:00 AM - 10:50 AM' },
      { id: 'L1', component: 'Lab', instructor: 'Rabia Khan', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Rabia Khan', meets: 'Fri, 3:00 PM - 5:50 PM' },
      { id: 'L3', component: 'Lab', instructor: 'Yushma Umar', meets: 'Thu, 11:00 AM - 1:50 PM' },
    ],
  },
  {
    code: 'ECON 3403', title: 'Managing Pakistan’s Economy', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Syed Ali Hasanain', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ECON 352', title: 'International Finance', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Usman Elahi', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ECON 371', title: 'Public Economics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Syed Muhammad Hasan', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 411', title: 'Advanced Microeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Mushtaq Ahmad Khan', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'ECON 414', title: 'Applied Microeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Abid Aman Burki', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ECON 421', title: 'Advanced Macroeconomics', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Syed Zahid Ali', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ECON 428', title: 'East Asian Economies', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Ahmed M. Khalid', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'ECON 4303', title: 'Causal Inference and Research Design for Policy Evaluation', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Tareena Musaddiq', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ECON 435', title: 'Advanced Game Theory', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Amin Hussain', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'ECON 4410', title: 'Issues in Economic Policy', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Ijaz Nabi & Nadia Mukhtar Sayed', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ECON 521', title: 'Macroeconomic Analysis', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Syed Zahid Ali', meets: 'Mon & Wed, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'ECON 532', title: 'Econometrics and Research Methodology II', credits: 4, department: 'Economics',
    sections: [
      { id: 'S1', instructor: 'Muhammad Farooq Naseer', meets: 'Tue & Thu, 9:00 AM - 10:50 AM' },
    ],
  },

  // Education
  {
    code: 'EDU 210', title: 'Critical Debates in Education', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Jasir Shahbaz', meets: 'Tue & Thu, 11:30 AM - 12:45 PM' },
    ],
  },
  {
    code: 'EDU 213', title: 'Philosophy of Education', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Hasham Nasir', meets: 'Tue, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDU 216', title: 'Globalization and Language', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Sannia Hussain', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'EDU 225', title: 'Motivation and Learning', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Aaishay Haque', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'EDU 232', title: 'Biological Basis of Behavior', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Fizza Suhail', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EDU 250', title: 'Education in the Pakistani Context', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Jasir Shahbaz', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'EDU 263', title: 'Quantitative Research Methods', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Ahmad Ayub', meets: 'Mon & Wed, 2:30 PM - 3:45 PM' },
    ],
  },
  {
    code: 'EDU 265', title: 'Introduction to Education Policy', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Wajiha Saqib', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'EDU 3102', title: 'Exploring [Cultural] Diversity Through the Arts in Education', department: 'Education',
  },
  {
    code: 'EDU 3204', title: 'Enhancing Inclusion: Exploring Autism and Intellectual Disability', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Aaishay Haque', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'EDU 3208', title: 'Beyond the Test: Assessment for Learning', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Ayesha Malik Khan', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'EDU 3209', title: 'Mindfulness and Resilience', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Fizza Suhail', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EDU 3215', title: 'Understanding Diversity in Disability', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Mariam Haider', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'EDU 324', title: 'Effective Teaching and Learning in Higher Education', department: 'Education',
  },
  {
    code: 'EDU 332', title: 'Curriculum Theory and History', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Joti Ghani', meets: 'Mon & Wed, 12:00 PM - 1:15 PM' },
    ],
  },
  {
    code: 'EDU 345', title: 'Practicing Leadership', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Hasham Nasir', meets: 'Tue, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EDU 346', title: 'Cultivating Authentic Leadership: A Journey into Self-Discovery', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Muhammad Tayyab Iftikhar', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'EDU 367', title: 'Learning Crisis and Education Systems: Lessons for Pakistan', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Faisal Bari', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'EDU 368', title: 'Student Voice, Participation and Educational Change', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Khansa Maria', meets: 'Mon, 9:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'EDU 374', title: 'Understanding Education Through Data', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'EDU 375', title: 'Personal Productivity, Growth and Effectiveness', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Amina Mahmood', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'EDU 376', title: 'Seminar in Comparative International Education', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Wajiha Saqib', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EDU 392', title: 'Power, Knowledge, and Education', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Khansa Maria', meets: 'Mon, 1:30 PM - 4:20 PM' },
    ],
  },
  {
    code: 'EDU 413', title: 'What does it mean to \'be educated\'?', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Irfan Muzaffar', meets: 'Mon, 11:00 AM - 1:50 PM' },
    ],
  },
  {
    code: 'EDU 454', title: 'Foundations of Educational Assessment', department: 'Education',
  },
  {
    code: 'EDU 513', title: 'Learning Crisis and Education Systems: Lessons for Pakistan', department: 'Education',
  },
  {
    code: 'EDU 541', title: 'School Effectiveness and Development', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Jessica Albrent', meets: 'Tue, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDU 555', title: 'Exploring [Cultural] Diversity Through the Arts in Education', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Razia Iram Sadik', meets: 'Wed, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EDU 561', title: 'Applied Data Analysis', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Mohammad Mansoor Khan', meets: 'Wed, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDU 562', title: 'Data Lab', credits: 1, department: 'Education',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Ahmad Ayub', meets: 'Mon, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDU 565', title: 'Foundations of Educational Assessment', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Farah Nadeem', meets: 'Fri, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EDU 623', title: 'Effective Teaching and Learning in Higher Education', credits: 3, department: 'Education',
    sections: [
      { id: 'S1', instructor: 'Mariam Haider', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'EDUX 541', title: 'School Effectiveness and Development', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Sadaf Latafat', meets: 'Sun, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDUX 543', title: 'Essential Management Tools for Aspiring Educational Leaders', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Bilal Ahsan Malik', meets: 'Sat, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDUX 561', title: 'Applied Data Analysis', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Mohammad Mansoor Khan', meets: 'Sat & Sun, 9:00 AM - 10:50 AM' },
    ],
  },
  {
    code: 'EDUX 562', title: 'Data Lab', credits: 1, department: 'Education',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Ahmad Ayub', meets: 'Sat & Sun, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'EDUX 624', title: 'Leadership and Administration in Higher Education', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Sadaf Latafat', meets: 'Sat, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'EDUX 628', title: 'Politics and Practice of Education Reform', credits: 3, department: 'Education',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Irfan Muzaffar', meets: 'Sat, 11:00 AM - 12:50 PM' },
    ],
  },

  // Electrical Engineering
  {
    code: 'EE 201', title: 'Introduction to Programming', credits: 4, department: 'Electrical Engineering',
  },
  {
    code: 'EE 202', title: 'Data Structures', credits: 3, department: 'Electrical Engineering',
  },
  {
    code: 'EE 241L', title: 'Introductory Circuits Lab', credits: 2, department: 'Electrical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Muhammad Imran Cheema', meets: 'Thu, 9:30 AM - 3:20 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Muhammad Imran Cheema', meets: 'Fri, 12:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'EE 242', title: 'Circuits II', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Naveed Ul Hassan', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'EE 3002', title: 'Junior Design Studio - Robotics', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Hassan Jaleel', meets: 'Fri, 11:00 AM - 12:50 PM' },
      { id: 'L1', component: 'Lab', instructor: 'Hassan Jaleel & Mudassar Ejaz', meets: 'Mon, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EE 310', title: 'Signals and Systems', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Zubair Khalid', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'EE 315', title: 'Foundations of AI and Machine Learning', credits: 3, department: 'Electrical Engineering',
  },
  {
    code: 'EE 320', title: 'Computer Organization and Assembly Language', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Nadeem Ahmad Khan', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EE 324', title: 'Microcontroller and Interfacing', credits: 2, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Hafsa Qamar', meets: 'Mon & Wed, 10:00 AM - 10:50 AM' },
    ],
  },
  {
    code: 'EE 324L', title: 'Microcontroller and Interfacing Lab', credits: 1, department: 'Electrical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Hafsa Qamar', meets: 'Tue, 9:30 AM - 12:20 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Hafsa Qamar', meets: 'Thu, 9:30 AM - 12:20 PM' },
      { id: 'L3', component: 'Lab', instructor: 'Hafsa Qamar', meets: 'Fri, 9:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'EE 330', title: 'Electromagnetic Fields and Waves', credits: 3, department: 'Electrical Engineering',
  },
  {
    code: 'EE 341', title: 'Microelectronic Design', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ali Siddiqi', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'EE 356', title: 'Electrical Machines and Power Systems', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Raheel Zafar', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'EE 356L', title: 'Electrical Machines and Power Systems Lab', credits: 1, department: 'Electrical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Raheel Zafar', meets: 'Wed, 2:00 PM - 4:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Raheel Zafar', meets: 'Fri, 8:00 AM - 10:50 AM' },
      { id: 'L3', component: 'Lab', instructor: 'Raheel Zafar', meets: 'Mon, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EE 361', title: 'Feedback Control Systems', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Muhammad Tahir', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'EE 361L', title: 'Feedback Control Systems Lab', credits: 1, department: 'Electrical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Mudassar Ejaz & Muhammad Tahir', meets: 'Fri, 8:00 AM - 10:50 AM' },
      { id: 'L2', component: 'Lab', instructor: 'Mudassar Ejaz & Muhammad Tahir', meets: 'Fri, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EE 402', title: 'Principles and Techniques of Data Science', credits: 3, department: 'Electrical Engineering',
  },
  {
    code: 'EE 414', title: 'Deep Learning', credits: 3, department: 'Electrical Engineering',
  },
  {
    code: 'EE 415', title: 'Speech Processing', department: 'Electrical Engineering',
  },
  {
    code: 'EE 434', title: 'Principles of Optics', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Muhammad Imran Cheema', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'EE 452', title: 'Power Electronics', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Hafsa Qamar', meets: 'Tue & Thu, 1:00 PM - 2:15 PM' },
    ],
  },
  {
    code: 'EE 452L', title: 'Power Electronics Lab', credits: 1, department: 'Electrical Engineering',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Hafsa Qamar', meets: 'Fri, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'EE 475', title: 'Network-Centric Computing', department: 'Electrical Engineering',
  },
  {
    code: 'EE 483', title: 'Network Security', department: 'Electrical Engineering',
  },
  {
    code: 'EE 502', title: 'Electrodynamics', department: 'Electrical Engineering',
  },
  {
    code: 'EE 5104', title: 'Deep Vision Language Action Models', department: 'Electrical Engineering',
  },
  {
    code: 'EE 5106', title: 'Fundamentals of Data Engineering', department: 'Electrical Engineering',
  },
  {
    code: 'EE 5107', title: 'AI for Robotics', department: 'Electrical Engineering',
  },
  {
    code: 'EE 514', title: 'Foundations of AI and Machine Learning', department: 'Electrical Engineering',
  },
  {
    code: 'EE 517', title: 'Deep Learning', credits: 3, department: 'Electrical Engineering',
  },
  {
    code: 'EE 5205', title: 'Hardware Architectures for AI', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Muhammad Adeel Ahmed Pasha', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EE 522', title: 'Embedded Systems', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Muhammad Adeel Ahmed Pasha', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EE 523', title: 'VLSI Design', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Shahid Masud', meets: 'Tue & Thu, 2:30 PM - 3:45 PM' },
    ],
  },
  {
    code: 'EE 525', title: 'Photovoltaic Devices', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Nauman Zafar Butt', meets: 'Mon & Wed, 9:00 AM - 10:15 AM' },
    ],
  },
  {
    code: 'EE 5313', title: 'Principles of Optics', department: 'Electrical Engineering',
  },
  {
    code: 'EE 552', title: 'Power Electronics', department: 'Electrical Engineering',
  },
  {
    code: 'EE 552L', title: 'Power Electronics Lab', department: 'Electrical Engineering',
  },
  {
    code: 'EE 557', title: 'Electricity Markets', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Hassan Abbas Khan', meets: 'Tue & Thu, 3:00 PM - 4:15 PM' },
    ],
  },
  {
    code: 'EE 558', title: 'Battery Energy Storage Systems', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Ijaz Haider Naqvi', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'EE 563', title: 'Convex Optimization', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Hassan Mohy-Ud-Din', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'EE 584', title: 'Recent Developments in Blockchain Technology', credits: 3, department: 'Electrical Engineering',
    sections: [
      { id: 'S1', instructor: 'Basit Shafiq & 2 others', meets: 'Fri, 3:00 PM - 4:50 PM' },
      { id: 'R1', component: 'Recitation', instructor: 'Basit Shafiq & 2 others', meets: 'Fri, 5:00 PM - 5:50 PM' },
    ],
  },

  // Business Administration
  {
    code: 'EMBA 5012', title: 'Managerial Accounting and Control Systems', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Omair Haroon', meets: 'Fri, Sat, Sun, 2:35 PM - 4:40 PM' },
    ],
  },
  {
    code: 'EMBA 5021', title: 'Managerial Finance', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Syed Mubashir Ali', meets: 'Fri, Sat, Sun, 11:05 AM - 1:10 PM' },
    ],
  },
  {
    code: 'EMBA 5031', title: 'Operations and Supply Chain Management', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shakeel Sadiq Jajja', meets: 'Sat & Sun, 11:05 AM - 1:10 PM' },
    ],
  },
  {
    code: 'EMBA 5033', title: 'Innovation and Technology Management', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', meets: 'Fri, Sat, Sun, 8:30 AM - 10:35 AM' },
    ],
  },
  {
    code: 'EMBA 5051', title: 'Managing People', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Jawad Sarwar Naqvi Syed', meets: 'Sat & Sun, 8:30 AM - 10:35 AM' },
    ],
  },
  {
    code: 'EMBA 5053', title: 'Leading Organizations', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Ghulam Ali Arain', meets: 'Sat & Sun, 5:00 PM - 7:05 PM' },
    ],
  },
  {
    code: 'EMBA 5111', title: 'Managerial Economics', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Choudhry Tanveer Shehzad', meets: 'Sat & Sun, 2:35 PM - 4:40 PM' },
    ],
  },
  {
    code: 'EMBA 6241', title: 'Business Ethics', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Jawad Sarwar Naqvi Syed', meets: 'Sat & Sun, 11:05 AM - 1:10 PM' },
    ],
  },
  {
    code: 'EMBA 6304', title: 'Business Strategy', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Ehsan Ul Haque', meets: 'Sat & Sun, 2:35 PM - 4:40 PM' },
    ],
  },
  {
    code: 'FMG 6101', title: 'Financial Institutions and Markets', credits: 3, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Choudhry Tanveer Shehzad', meets: 'Fri, Sat, Sun, 4:30 PM - 6:30 PM' },
    ],
  },
  {
    code: 'FMG 6201', title: 'Corporate Finance and Valuation', credits: 3, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Fazal Jawad Seyyed', meets: 'Fri, Sat, Sun, 11:00 AM - 1:00 PM' },
    ],
  },
  {
    code: 'FMG 6301', title: 'Investments and Portfolio Management', credits: 3, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Syed Kumail Abbas Rizvi', meets: 'Fri, Sat, Sun, 2:00 PM - 4:00 PM' },
    ],
  },
  {
    code: 'FMG 6401', title: 'Entrepreneurial Finance and Venture Capital', credits: 3, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Salman Khan', meets: 'Fri, Sat, Sun, 8:30 AM - 10:30 AM' },
    ],
  },
  {
    code: 'HMI 6103', title: 'Leadership Challenges in Healthcare', credits: 1.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ghufran Ahmad', meets: 'Fri, Sat, Sun, 8:30 AM - 10:30 AM' },
    ],
  },
  {
    code: 'HMI 6104', title: 'Human Resource Management in Healthcare', credits: 1.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Jawad Sarwar Naqvi Syed', meets: 'Fri, Sat, Sun, 8:30 AM - 10:30 AM' },
    ],
  },
  {
    code: 'HMI 6201', title: 'Innovation and Entrepreneurship in Healthcare', credits: 3, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Ehsan Ul Haque', meets: 'Fri, Sat, Sun, 11:00 AM - 1:00 PM' },
    ],
  },
  {
    code: 'HMI 6204A', title: 'Advanced Analytics Healthcare - I', credits: 1.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Tabjeel Ashraf', meets: 'Fri, Sat, Sun, 4:30 PM - 6:30 PM' },
    ],
  },
  {
    code: 'HMI 6205', title: 'Healthcare Informatics, Digitalization, and AI', credits: 1.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Anjum Fayyaz & Sheikh Badar Khushnood', meets: 'Fri, Sat, Sun, 4:30 PM - 6:30 PM' },
    ],
  },
  {
    code: 'MBA 5022', title: 'Financial Management', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Syed Mubashir Ali' },
      { id: 'S2', instructor: 'Syed Mubashir Ali' },
    ],
  },
  {
    code: 'MBA 5101', title: 'Business Ethics and Islam', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Muhammad Azfar Nisar' },
      { id: 'S2', instructor: 'Muhammad Azfar Nisar' },
    ],
  },
  {
    code: 'MBA 5111', title: 'Managerial Economics', credits: 1, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Choudhry Tanveer Shehzad' },
      { id: 'S2', instructor: 'Choudhry Tanveer Shehzad' },
    ],
  },
  {
    code: 'MBA 5184', title: 'Business Intelligence', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Ussama Yaqub' },
      { id: 'S2', instructor: 'Ussama Yaqub' },
    ],
  },
  {
    code: 'MBA 5202', title: 'Managerial Accounting and Control', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Omair Haroon' },
      { id: 'S2', instructor: 'Omair Haroon' },
    ],
  },
  {
    code: 'MBA 5702', title: 'Decision Analysis', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Sheikh Attique Ur Rehman' },
      { id: 'S2', instructor: 'Sheikh Attique Ur Rehman' },
    ],
  },
  {
    code: 'MBA 5703', title: 'Operations Management Fundamentals', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Hassan Rauf Chaudhry' },
      { id: 'S2', instructor: 'Hassan Rauf Chaudhry' },
    ],
  },
  {
    code: 'MBA 5704', title: 'Operations Management-Technology, Innovation and Emerging Trends', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1' },
      { id: 'S2' },
    ],
  },
  {
    code: 'MBA 5801', title: 'Business Strategy', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Salma Zaman' },
      { id: 'S2', instructor: 'Salma Zaman' },
    ],
  },
  {
    code: 'MBA 5902', title: 'My Startup', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shehryar Shahid' },
      { id: 'S2', instructor: 'Muhammad Shehryar Shahid' },
    ],
  },
  {
    code: 'MBA 6025', title: 'Investments', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1' },
    ],
  },
  {
    code: 'MBA 6036', title: 'AI for Business Leadership', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Tanzeel Ur Rehman' },
    ],
  },
  {
    code: 'MBA 6037A', title: 'Leading Projects: Navigating Inception, Planning and Execution', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Samnan Ali' },
    ],
  },
  {
    code: 'MBA 6046', title: 'Business to Business', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Muhammad Luqman Awan' },
    ],
  },
  {
    code: 'MBA 6054A', title: 'Organizational Power and Politics', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Mohsin Bashir' },
    ],
  },
  {
    code: 'MBA 6064', title: 'Negotiation Skills', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ghufran Ahmad' },
    ],
  },
  {
    code: 'MBA 6070', title: 'Business, Government and Society', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Ghazal Mir Zulfiqar' },
    ],
  },
  {
    code: 'MBA 6132', title: 'Agribusiness and Value Chain Management', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Ahmed Umair & Syed Zahoor Hassan' },
    ],
  },
  {
    code: 'MBA 6213', title: 'Corporate Governance', credits: 0.5, department: 'Business Administration',
    sections: [
      { id: 'S1', instructor: 'Sheharyar Sikander Hamid' },
    ],
  },

  // Engineering
  {
    code: 'ENGG 100', title: 'Design and Measurement Lab', credits: 2, department: 'Engineering',
    sections: [
      { id: 'S1', instructor: 'Nauman Zafar Butt', meets: 'Tue, 9:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Nauman Ahmad Zaffar', meets: 'Wed, 8:00 AM - 8:50 AM' },
      { id: 'S3', instructor: 'Aeysha Khalique & Muhammad Hamza Humayun', meets: 'Tue, 8:00 AM - 8:50 AM' },
      { id: 'S4', instructor: 'Aeysha Khalique & Muhammad Hamza Humayun', meets: 'Wed, 11:00 AM - 11:50 AM' },
      { id: 'S5', instructor: 'Hafiz Muhammad Afzal & Shahid Usman Bin', meets: 'Wed, 11:00 AM - 11:50 AM' },
      { id: 'L1', component: 'Lab', instructor: 'Nauman Zafar Butt', meets: 'Tue, 10:00 AM - 2:50 PM' },
      { id: 'L2', component: 'Lab', instructor: 'Nauman Ahmad Zaffar', meets: 'Wed, 9:00 AM - 1:50 PM' },
      { id: 'L3', component: 'Lab', instructor: 'Aeysha Khalique & Muhammad Hamza Humayun', meets: 'Tue, 9:00 AM - 1:50 PM' },
      { id: 'L4', component: 'Lab', instructor: 'Muhammad Faryad & Muhammad Hamza Humayun', meets: 'Wed, 12:00 PM - 4:50 PM' },
      { id: 'L5', component: 'Lab', instructor: 'Hafiz Muhammad Afzal & Shahid Usman Bin', meets: 'Wed, 12:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'ENGG 563', title: 'Advanced Topics in Climate Science and Modeling', credits: 3, department: 'Engineering',
    sections: [
      { id: 'S1', instructor: 'Zubair Khalid', meets: 'Mon & Wed, 9:00 AM - 10:15 AM' },
    ],
  },

  // English
  {
    code: 'ENGL 1111', title: 'The Word and the World', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Furrukh A. Khan', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ENGL 2713', title: 'Literature of Conflict', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Furrukh A. Khan', meets: 'Tue & Thu, 4:30 PM - 6:20 PM' },
    ],
  },
  {
    code: 'ENGL 2811', title: 'Rethinking the Politics of Harem in Literature: Women, Islam, and Gendered Spaces', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Sadia Zulfiqar', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ENGL 2861', title: 'Introduction to English Poetry: Canons and Close Reading', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Raniya Hosain', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ENGL 3151', title: 'End of Nature: Disaster and Geopolitics in Environmental Fiction', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Saba Pirzadeh', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ENGL 3355', title: 'The Female Gothic', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Raniya Hosain', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'ENGL 3811', title: 'Maternal Figures and National Fictions in the Anglophone World', department: 'English',
  },
  {
    code: 'ENGL 3852', title: 'Strange Horizons: Speculative Fictions and Other Worlds', credits: 4, department: 'English',
    sections: [
      { id: 'S1', instructor: 'Tom Edward Sewel', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },

  // Environmental Science
  {
    code: 'ENV 102', title: 'Introduction to Environmental Studies', credits: 4, department: 'Environmental Science',
    sections: [
      { id: 'S1', instructor: 'Sana Khosa', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ENV 210', title: 'Methods in Environmental Studies', credits: 4, department: 'Environmental Science',
    sections: [
      { id: 'S1', instructor: 'Fazilda Nabeel', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'ENV 244', title: 'Modeling the Environment', department: 'Environmental Science',
  },
  {
    code: 'ENV 245', title: 'Urban Infrastructure and Services', department: 'Environmental Science',
  },
  {
    code: 'ENV 332', title: 'End of Nature: Disaster and Geopolitics in Environmental Fiction', department: 'Environmental Science',
  },
  {
    code: 'ENV 334', title: 'Politics of Water', credits: 4, department: 'Environmental Science',
    sections: [
      { id: 'S1', instructor: 'Fazilda Nabeel', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'ENV 336', title: 'The Politics of Resources', credits: 4, department: 'Environmental Science',
  },
  {
    code: 'ENV 342', title: 'Environmentalism and Development', credits: 4, department: 'Environmental Science',
    sections: [
      { id: 'S1', instructor: 'Maryam Ibrahim', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'ENV 343', title: 'Introduction to Mobilities Studies', department: 'Environmental Science',
  },
  {
    code: 'ENV 344', title: 'Urban Transformations in the Global South', department: 'Environmental Science',
  },
  {
    code: 'ENV 353', title: 'Capitalism and Living Planet', department: 'Environmental Science',
  },
  {
    code: 'ENV 444', title: 'The Anthropology of the Rural', department: 'Environmental Science',
  },
  {
    code: 'ENV 452', title: 'Gender and the City in the Global South', department: 'Environmental Science',
  },

  // Finance
  {
    code: 'FINN 100', title: 'Principles of Finance', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Bushra Naqvi', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Bushra Naqvi', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S3', instructor: 'Salman Khan', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S4', instructor: 'Salman Khan', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
      { id: 'S5', instructor: 'Zainab Mehmood', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'S6', instructor: 'Zainab Mehmood', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S7', instructor: 'Syed Hashim Mahmood Ali', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S8', instructor: 'Syed Hashim Mahmood Ali', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'S9', instructor: 'Syed Hashim Mahmood Ali', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'FINN 200', title: 'Intermediate Finance', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Fazal Jawad Seyyed', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'FINN 222', title: 'Introduction to Mathematics of Finance', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Ayesha Ahmad', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'FINN 242', title: 'Islamic Capital Markets and Instruments', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Talha Farrukh', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'FINN 243', title: 'Fintech Revolution: Market Disruption and Emerging Opportunities', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Syed Hashim Mahmood Ali', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'FINN 321', title: 'Econometrics', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Syed Aun Raza Rizvi', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'FINN 341A', title: 'Financial Institutions and Markets', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Samir Ahmed', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'FINN 353', title: 'Investments', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Talha Farrukh', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'FINN 372', title: 'Actuarial Sciences and Insurance', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Nauman Afzal Cheema', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'FINN 400', title: 'Applied Corporate Finance', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Syed Aun Raza Rizvi', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S2', instructor: 'Syed Aun Raza Rizvi', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'FINN 422', title: 'Quantitative Finance', credits: 4, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Sultan Sial', meets: 'Tue & Thu, 5:00 PM - 6:30 PM' },
      { id: 'L1', component: 'Lab', instructor: 'Sultan Sial', meets: 'Tue, 3:30 PM - 4:20 PM' },
    ],
  },
  {
    code: 'FINN 441', title: 'Islamic Banking and Finance', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Saad Azmat', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'FINN 453', title: 'Financial Derivatives', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Ayesha Ahmad', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'FINN 454', title: 'Portfolio Management', credits: 3, department: 'Finance',
    sections: [
      { id: 'S1', instructor: 'Hamayoon Shah', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },

  // Law
  {
    code: 'GSL 102', title: 'Chinese Language for Beginners (HSK Level 1)', credits: 4, department: 'Law',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Hui Qi', meets: 'Mon & Wed, 9:00 AM - 10:50 AM' },
    ],
  },
  {
    code: 'LAW 101', title: 'Introduction to Legal Reasoning', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Madiha Talat', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 102', title: 'Introduction to Pakistan Legal System', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Summaiya Zaidi', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'LAW 210', title: 'Concept of Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Aisha Ahmad', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Sarah Humayun', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
      { id: 'S3', instructor: 'Sarah Humayun', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'LAW 220', title: 'Contracts', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Saad Amir', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
      { id: 'S2', instructor: 'Syeda Zehra Zaidi', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
      { id: 'S3', instructor: 'Syeda Zehra Zaidi', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
      { id: 'S4', instructor: 'Saad Amir', meets: 'Tue & Thu, 1:30 PM - 3:20 PM' },
    ],
  },
  {
    code: 'LAW 223', title: 'Commercial Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Uzair Kayani', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Sheharyar Sikander Hamid', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
      { id: 'S3', instructor: 'Faiza', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'LAW 224', title: 'Property Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Ahmed Hasan Khan', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
      { id: 'S2', instructor: 'Ahmed Hasan Khan', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 225', title: 'Islamic Legal Theory', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Abdul Rahman Mustafa', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Abdul Rahman Mustafa', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
      { id: 'S3', instructor: 'Syed Zainuddin Moulvi', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'LAW 232', title: 'Public Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Adnan Sattar', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
      { id: 'S2', instructor: 'Muhammad Azeem', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
      { id: 'S3', instructor: 'Zaki Rahman', meets: 'Mon & Wed, 3:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'LAW 240', title: 'Criminal Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Angbeen Atif Mirza', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Marva Khan', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
      { id: 'S3', instructor: 'Hammad Saeed', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
      { id: 'S4', instructor: 'Aiyan Tariq Bhutta', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 320', title: 'Equity, Specific Relief and Trusts', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Azwar Shakeel', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'LAW 3225', title: 'Cross Border Transactions in Asia', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Faisal Habib Khan', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'LAW 3226', title: 'Artificial Intelligence and Law: Science, Jurisprudence, Profession, and Legal Education', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Syed Mansoor Ali Shah & Syed Mohammed Hussain', meets: 'Mon & Wed, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'LAW 3227', title: 'Advanced Corporate Law and Governance', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Sheharyar Sikander Hamid', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 323', title: 'Tax Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Akhtar Ali & Asim Zulfiqar Ali', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 3505', title: 'The Law of the Sea', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Faten Loussaief', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'LAW 3506', title: 'Advanced Business Law I', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 3507', title: 'Advanced Business Law II', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'LAW 3611', title: 'Family Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Sahar Zareen Bandial', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
      { id: 'S2', instructor: 'Fahad Malik', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 396', title: 'International Environmental Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Sikandar Ahmed Shah', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'LAW 4103', title: 'Martial Law', credits: 2, department: 'Law',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Sadaf Aziz', meets: 'Fri, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'LAW 426', title: 'Marxist Theories of Law', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Aisha Ahmad', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'LAW 4308', title: 'Law, Technology and the Regulation of Social Media', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Muhammad Hassan Abdullah Niazi', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'LAW 4507', title: 'Refugee Law and Migration', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Madiha Talat', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'LAW 4508', title: 'International Commercial Arbitration', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Syed Mansoor Ali Shah', meets: 'Tue & Thu, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'LAW 4513', title: 'Constitutionalization of Gender in Pakistan', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Marva Khan', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'LAW 470', title: 'Evidence', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Muhammad Azeem', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
      { id: 'S2', instructor: 'Fahad Malik', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'LAW 472', title: 'Criminal Procedure', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Haider Rasul Mirza', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 4906', title: 'LUMS Law Clinic', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Maira Mumtaz', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'LAW 4922', title: 'Human Rights Clinic I', credits: 4, department: 'Law',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Sadaf Aziz', meets: 'Fri, 2:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 4924', title: 'Prison Paralegal Clinic', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Maira Mumtaz & Muhammad Qadeer Alam', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 4926', title: 'Advanced Public Law I', credits: 3, department: 'Law',
    sections: [
      { id: 'S1', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'LAW 4927', title: 'Advanced Public Law II', credits: 4, department: 'Law',
    sections: [
      { id: 'S1', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LAW 500', title: 'Legal Research and Methodology', credits: 3, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Raza Saeed', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'LAW 583', title: 'Advanced Topics in Constitutional Law', credits: 3, department: 'Law',
    sections: [
      { id: 'S1' },
    ],
  },
  {
    code: 'LAW D130', title: 'General Laws - I', credits: 0.5, department: 'Law',
    sections: [
      { id: 'S1', instructor: 'Saad Amir & Syeda Zehra Zaidi', meets: 'Mon & Wed, 8:30 AM - 10:30 AM' },
      { id: 'S2', instructor: 'Fahad Malik & Sheharyar Sikander Hamid', meets: 'Mon & Wed, 2:00 PM - 4:00 PM' },
    ],
  },

  // Gender Studies
  {
    code: 'GSS 210', title: 'Introduction to Gender and Sexuality Studies', credits: 4, department: 'Gender Studies',
    sections: [
      { id: 'S1', instructor: 'Maria Amir', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'GSS 242', title: 'Gender and Power', department: 'Gender Studies',
  },
  {
    code: 'GSS 262', title: 'Rethinking the Politics of Harem in Literature: Women, Islam, and Gendered Spaces', department: 'Gender Studies',
  },
  {
    code: 'GSS 302', title: 'Feminist Theory', credits: 4, department: 'Gender Studies',
    sections: [
      { id: 'S1', instructor: 'Sameera Abbas', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'GSS 3604', title: 'The Female Gothic', department: 'Gender Studies',
  },
  {
    code: 'GSS 375', title: 'Maternal Figures and National Fictions in the Anglophone World', credits: 4, department: 'Gender Studies',
    sections: [
      { id: 'S1', instructor: 'Sameera Abbas', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'GSS 422', title: 'Gender and the City in the Global South', department: 'Gender Studies',
  },
  {
    code: 'GSS 442', title: 'Constitutionalization of Gender in Pakistan', department: 'Gender Studies',
  },

  // History
  {
    code: 'HIST 124', title: 'The World Since 1453', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Waqar Zaidi', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'HIST 127', title: 'A Peoples History of Pakistan', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Ilyas Ahmad Chattha', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'HIST 2112', title: 'Mughal Monuments of Lahore: Appropriation, Conservation and Tourism', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Nadhra Shahbaz Naeem Khan', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'HIST 2202', title: 'The Indian Ocean', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Ameem Lutfi', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'HIST 2211', title: 'Modern East Asian History', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Hassan Haider Karrar', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'HIST 2213', title: 'Foundations of Modern South Asian History', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Ali Usman Qasmi', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'HIST 2322', title: 'A Brief history of Evil', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ali Raza', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'HIST 293', title: 'Classical Sanskrit: Intermediate Level', department: 'History',
  },
  {
    code: 'HIST 3202', title: 'Civil War in the 20th Century', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Ilyas Ahmad Chattha', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'HIST 3219', title: 'Capitalism: A History', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Waqar Zaidi', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'HIST 329', title: 'The Cold War', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Hassan Haider Karrar', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'HIST 3305', title: 'What is "Islamic" history?', department: 'History',
  },
  {
    code: 'HIST 343', title: 'Progress and its Discontents', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Mian Muhammad Nauman Faizi & Muhammad Ali Raza', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'HIST 4204', title: 'After the Page: Urdu Print Histories in the Digital Age', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Saman Tariq Malik', meets: 'Mon & Wed, 1:00 PM - 2:50 PM' },
    ],
  },
  {
    code: 'HIST 4303', title: 'Ethnographies of the Past', credits: 4, department: 'History',
    sections: [
      { id: 'S1', instructor: 'Ameem Lutfi', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },

  // Humanities & Social Sciences
  {
    code: 'HSS 101', title: 'First Year Advising Tutorial', credits: 0.5, department: 'Humanities & Social Sciences',
    sections: [
      { id: 'S1', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S2', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S3', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S4', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S5', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S6', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S7', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S8', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S9', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S10', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S11', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S12', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S13', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S14', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S15', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S16', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S17', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S18', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S19', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S20', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S21', meets: 'Fri, 10:00 AM - 12:50 PM' },
    ],
  },

  // Humanities
  {
    code: 'HUM 513', title: 'Material Culture and Object Histories', credits: 3, department: 'Humanities',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Nadhra Shahbaz Naeem Khan', meets: 'Wed, 3:30 PM - 6:20 PM' },
    ],
  },
  {
    code: 'HUM 532', title: 'Orientalism and its Consequences: A case study of Ibn Khaldun', credits: 3, department: 'Humanities',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Baqar Hassan Syed', meets: 'Fri, 2:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'HUM 542', title: 'Women’s Labor in South Asia: Literature, theory, and history', credits: 3, department: 'Humanities',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Sameera Abbas', meets: 'Thu, 2:00 PM - 4:50 PM' },
    ],
  },

  // Languages
  {
    code: 'LANG 1204', title: 'Kashmiri I', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Khawaja Zahid Aziz', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LANG 122', title: 'Introduction to Balochi Language', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Hameed Ullah', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LANG 123', title: 'Introduction to Punjabi Language', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Zahid Hussain', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'LANG 124', title: 'Introduction to Arabic Language', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Hafiz Abdul Qadeer', meets: 'Mon & Wed, 4:30 PM - 6:20 PM' },
      { id: 'S2', instructor: 'Hafiz Abdul Qadeer', meets: 'Tue & Thu, 4:30 PM - 6:20 PM' },
    ],
  },
  {
    code: 'LANG 127', title: 'Introduction to Persian Language', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Samina Arifa', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Samina Arifa', meets: 'Tue & Thu, 2:30 PM - 4:20 PM' },
    ],
  },
  {
    code: 'LANG 128', title: 'Sindhi for Non-Sindhi Speakers', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Ashok Kumar Khatri', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
      { id: 'S2', instructor: 'Ashok Kumar Khatri', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'LANG 129', title: 'Pashto for Non-Native Speakers', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Imad', meets: 'Mon & Wed, 11:00 AM - 12:50 PM' },
      { id: 'S2', instructor: 'Imad', meets: 'Tue & Thu, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'LANG 2207', title: 'Enhancing Urdu Reading and Writing Skills', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Zahid Hussain', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'LANG 2209', title: 'Classical Sanskrit: Intermediate Level', credits: 4, department: 'Languages',
    sections: [
      { id: 'S1', instructor: 'Shahid Rasheed', meets: 'Mon & Wed, 4:30 PM - 6:20 PM' },
    ],
  },

  // Mathematics
  {
    code: 'MATH 101', title: 'Calculus I', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', meets: 'Tue & Thu, 11:30 AM - 12:45 PM' },
      { id: 'S2', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S3', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'MATH 102', title: 'Calculus II', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', meets: 'Mon, Wed, Fri, 12:00 PM - 12:50 PM' },
    ],
  },
  {
    code: 'MATH 120', title: 'Linear Algebra with Differential Equations', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Ali Ashher Zaidi', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
      { id: 'S2', instructor: 'Ali Ashher Zaidi', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'MATH 120H', title: 'Linear Algebra I (Honours)', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Adnan Khan & Waqas Ali Azhar', meets: 'Tue & Thu, 10:00 AM - 11:15 AM' },
    ],
  },
  {
    code: 'MATH 205', title: 'Introduction to Analysis I', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Waqas Ali Azhar', meets: 'Tue & Thu, 4:30 PM - 5:45 PM' },
    ],
  },
  {
    code: 'MATH 230', title: 'Probability', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Reza Abdolmaleki', meets: 'Tue & Thu, 3:00 PM - 4:15 PM' },
      { id: 'S2', instructor: 'Sultan Sial', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'MATH 232', title: 'Introduction to Game Theory', credits: 4, department: 'Mathematics',
  },
  {
    code: 'MATH 3110', title: 'Introduction to Differential Geometry', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Shaheen Nazir', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'MATH 320', title: 'Algebra I', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Haniya Azam & Shaheen Nazir', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
    ],
  },
  {
    code: 'MATH 325', title: 'Convex Optimization', department: 'Mathematics',
  },
  {
    code: 'MATH 4102', title: 'Qualitative Differential Equation', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Adnan Khan', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'MATH 419', title: 'Method of Applied Mathematics I', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Adnan Khan & Sultan Sial', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'MATH 429', title: 'Algebraic Topology', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Haniya Azam', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MATH 445', title: 'Operations Research II', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Kamran Rashid', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'MATH 501', title: 'Mathematical Analysis', credits: 3, department: 'Mathematics',
    sections: [
      { id: 'S1', instructor: 'Shaheen Nazir', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'MATH 510', title: 'Advanced Qualitative Differential Equation', department: 'Mathematics',
  },
  {
    code: 'MATH 515', title: 'Method of Applied Mathematics I', department: 'Mathematics',
  },
  {
    code: 'MATH 528', title: 'Advanced Algebraic Topology', department: 'Mathematics',
  },
  {
    code: 'MATH 548', title: 'Operational Research II', department: 'Mathematics',
  },

  // Managerial Economics
  {
    code: 'MECO 111', title: 'Principles of Microeconomics', credits: 3, department: 'Managerial Economics',
    sections: [
      { id: 'S1', instructor: 'Rabia Khan', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'MECO 121', title: 'Principles of Macroeconomics', credits: 3, department: 'Managerial Economics',
    sections: [
      { id: 'S1', instructor: 'Misbah Tanveer Chaudhry', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S2', instructor: 'Misbah Tanveer Chaudhry', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S3', instructor: 'Sana Sami', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S4', instructor: 'Sana Sami', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S5', instructor: 'Sana Sami', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'S6', instructor: 'Abid Raza Khan', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S7', instructor: 'Abid Raza Khan', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'S8', instructor: 'Abid Raza Khan', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
      { id: 'S9', instructor: 'Abid Raza Khan', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },

  // Management
  {
    code: 'MGMT 142', title: 'Principles of Management', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Muhammad Aneeq Ismail', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S2', instructor: 'Anwar Khurshid', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'S3', instructor: 'Fizza Khalid Chaudhry', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MGMT 212', title: 'Business Communication', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Mehroz Sajjad', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Mehroz Sajjad', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S3', instructor: 'Anjum Fayyaz', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S4', instructor: 'Anjum Fayyaz', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S5', instructor: 'Jazib Zahir', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S6', instructor: 'Jazib Zahir', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'MGMT 213', title: 'Business Chinese', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Hui Qi', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MGMT 242', title: 'Business Ethics and Corporate Social Responsibility', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Asif Iftikhar', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'S2', instructor: 'Asif Iftikhar', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S3', instructor: 'Asif Iftikhar', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'MGMT 243', title: 'Public Administration', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Mohsin Bashir', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MGMT 244', title: 'Reforming The Public Sector', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ajmal', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'MGMT 247', title: 'Public Financial Management', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Sajid Siddique', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'MGMT 252', title: 'Logic and Critical Thinking', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Razi Allah Lone', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S2', instructor: 'Razi Allah Lone', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
      { id: 'S3', instructor: 'Muhammad Shabbir Ahsen', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'S4', instructor: 'Muhammad Shabbir Ahsen', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'S5', instructor: 'Amber Riaz', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
      { id: 'S6', instructor: 'Ayesha Masood', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'MGMT 260', title: 'Business Law', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Ali Sultan', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
      { id: 'S2', instructor: 'Ali Sultan', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S3', instructor: 'Ali Sultan', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'MGMT 267', title: 'Advanced Corporate Law and Governance', department: 'Management',
  },
  {
    code: 'MGMT 283', title: 'Fundamentals of Hospitality Management', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Shireen Waheed', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'MGMT 284', title: 'Foundations of Entrepreneurship', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Fizza Kanwal', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MGMT 362', title: 'Rethinking Policy: Critical Perspectives on Pakistan\'s Agricultural Development', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ahsan Rana', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'MGMT 373', title: 'Personal Effectiveness', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Adnan Zahid', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'MGMT 384', title: 'Entrepreneurship and Management in the Restaurant Industry', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Shireen Waheed', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'MGMT 389', title: 'Fashion Management', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Sahar Atif', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'MGMT 400', title: 'Strategic Business Management', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Anjum Fayyaz', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
      { id: 'S2', instructor: 'Anjum Fayyaz', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'S3', instructor: 'Adnan Zahid', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'MGMT 462', title: 'Modern Thought in Social Policy', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Muhammad Ahsan Rana', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MGMT 481', title: 'Entrepreneurship', credits: 3, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Sahar Atif', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'MGMT D100', title: 'Communication Skills for Revenue Officers', credits: 0.5, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Mehroz Sajjad', meets: 'Mon & Wed, 2:00 PM - 4:00 PM' },
      { id: 'S2', instructor: 'Mehroz Sajjad', meets: 'Mon & Wed, 4:00 PM - 6:00 PM' },
    ],
  },
  {
    code: 'MGMT D110', title: 'Enforcement and Border Management', credits: 1, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Syed Muhammad Hasan', meets: 'Thu & Fri, 2:00 PM - 4:00 PM' },
    ],
  },
  {
    code: 'MGMT D120', title: 'Export Operations, Transit and Transshipment', credits: 1, department: 'Management',
    sections: [
      { id: 'S1', instructor: 'Syed Muhammad Hasan', meets: 'Thu & Fri, 4:00 PM - 6:00 PM' },
    ],
  },

  // Marketing
  {
    code: 'MKTG 201', title: 'Principles of Marketing', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Aaminah Zaman Malik', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Aaminah Zaman Malik', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
      { id: 'S3', instructor: 'Komal Zain', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S4', instructor: 'Komal Zain', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
      { id: 'S5', instructor: 'Saima Mujtaba Rana', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'MKTG 302', title: 'Digital Marketing', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Komal Zain', meets: 'Tue & Thu, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'MKTG 322', title: 'Sales Force Management', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Muhammad Luqman Awan', meets: 'Tue & Thu, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'MKTG 323', title: 'Channel Management', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Muhammad Luqman Awan', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'MKTG 324', title: 'Integrated Marketing Communications', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Saima Mujtaba Rana', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },
  {
    code: 'MKTG 332', title: 'Consumer Behaviour', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Ateeq Abdul Rauf', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'MKTG 343', title: 'Marketing Models', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Muhammad Asim', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'MKTG 344', title: 'Data Driven Marketing', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Mohammad Haroon Khan Tarar', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MKTG 345', title: 'Data Analytics for New Product Development', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Muhammad Asim', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'MKTG 392', title: 'Brand Management', credits: 3, department: 'Marketing',
    sections: [
      { id: 'S1', instructor: 'Moeen Naseer Butt', meets: 'Mon & Wed, 12:30 PM - 1:45 PM' },
    ],
  },

  // Organisational Science
  {
    code: 'ORSC 201', title: 'Organizational Behaviour', credits: 3, department: 'Organisational Science',
    sections: [
      { id: 'S1', instructor: 'Muhammad Abdur Rahman Malik', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
      { id: 'S2', instructor: 'Muhammad Abdur Rahman Malik', meets: 'Mon & Wed, 11:00 AM - 12:15 PM' },
      { id: 'S3', instructor: 'Muhammad Aneeq Ismail', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
      { id: 'S4', instructor: 'Muhammad Aneeq Ismail', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S5', instructor: 'Anwar Khurshid', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S6', instructor: 'Fizza Kanwal', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'ORSC 341', title: 'Human Resource Management', credits: 3, department: 'Organisational Science',
    sections: [
      { id: 'S1', instructor: 'Faiza Ali', meets: 'Mon & Wed, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'ORSC 8101', title: 'Seminar in Organizational Behavior', credits: 3, department: 'Organisational Science',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Faiza Ali', meets: 'Wed, 10:00 AM - 1:00 PM' },
    ],
  },

  // Philosophy
  {
    code: 'PHIL 132', title: 'Introduction to Logic', credits: 4, department: 'Philosophy',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shabbir Ahsen', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'PHIL 213', title: 'History of Western Philosophy from Descarte to Kant', credits: 4, department: 'Philosophy',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shabbir Ahsen', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'PHIL 352', title: 'Philosophy of Psychology', credits: 4, department: 'Philosophy',
    sections: [
      { id: 'S1', instructor: 'Amber Riaz', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
      { id: 'R1', component: 'Recitation', instructor: 'Amber Riaz' },
    ],
  },
  {
    code: 'PHIL 425', title: 'Ethics of Work and Labor', department: 'Philosophy',
  },

  // Physics
  {
    code: 'PHY 104', title: 'Modern Physics', credits: 4, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Adam Zaman Chaudhry', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'S2', instructor: 'Adam Zaman Chaudhry', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
      { id: 'R1', component: 'Recitation', instructor: 'Adam Zaman Chaudhry', meets: 'Thu, 1:00 PM - 1:50 PM' },
      { id: 'R2', component: 'Recitation', instructor: 'Adam Zaman Chaudhry', meets: 'Fri, 5:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'PHY 242', title: 'Exploring Black Holes', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Syed Moeez Hassan', meets: 'Tue & Thu, 12:30 PM - 1:45 PM' },
    ],
  },
  {
    code: 'PHY 304', title: 'Computational Physics', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Tajdar Mufti', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
    ],
  },
  {
    code: 'PHY 305', title: 'Electromagnetic Fields and Waves', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Bilal Khalid', meets: 'Mon & Wed, 9:30 AM - 10:45 AM' },
    ],
  },
  {
    code: 'PHY 307', title: 'Fundamentals of Astronomy - I', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Muhammad Zeeshan', meets: 'Mon & Wed, 11:30 AM - 12:45 PM' },
    ],
  },
  {
    code: 'PHY 312', title: 'Quantum Mechanics II', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', meets: 'Tue & Thu, 8:00 AM - 9:15 AM' },
    ],
  },
  {
    code: 'PHY 337', title: 'Molecular Spectroscopy', department: 'Physics',
  },
  {
    code: 'PHY 362', title: 'Fluid Mechanics', department: 'Physics',
  },
  {
    code: 'PHY 416', title: 'Principles of Optics', department: 'Physics',
  },
  {
    code: 'PHY 480', title: 'Seminars in Physics', credits: 1, department: 'Physics',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Syed Moeez Hassan', meets: 'Fri, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'PHY 501', title: 'Electrodynamics', department: 'Physics',
  },
  {
    code: 'PHY 505', title: 'Computational Physics', department: 'Physics',
  },
  {
    code: 'PHY 506', title: 'Fundamentals of Astronomy - I', credits: 3, department: 'Physics',
  },
  {
    code: 'PHY 5104', title: 'Quantum Machine Learning', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Muhammad Faryad', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'PHY 5115', title: 'Principles of Optics', department: 'Physics',
  },
  {
    code: 'PHY 517', title: 'Quantum Mechanics', department: 'Physics',
  },
  {
    code: 'PHY 532', title: 'Photovoltaic Devices', department: 'Physics',
  },
  {
    code: 'PHY 544', title: 'Topological Methods in Physics', credits: 3, department: 'Physics',
    sections: [
      { id: 'S1', instructor: 'Rizwan Khalid', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'PHY 712', title: 'Seminars in Physics', department: 'Physics',
  },

  // Political Science
  {
    code: 'POL 100', title: 'Introduction to Political Science', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Shahab Ud Din Ahmad', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Younis Sarwer', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
      { id: 'S3', instructor: 'Mariam Farooq Awan', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'POL 203', title: 'Introduction to Political Theory', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Adeel Hamza', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
      { id: 'S2', instructor: 'Adeel Hamza', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
      { id: 'S3', instructor: 'Adeel Hamza', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'POL 212', title: 'Class Structure in Pakistan', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Ateeb Ahmed', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'POL 213', title: 'Literature of Conflict', department: 'Political Science',
  },
  {
    code: 'POL 2202', title: 'Liberalism, the State and the War on Terror', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Umair Rasheed', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'POL 225', title: 'Politics of South Asia', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Mariam Farooq Awan', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'POL 2313', title: 'Civil Society and Social Movements', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Umair Rasheed', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'POL 254', title: 'Anticolonial Movement and the Postcolonial Politics', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Mariam Farooq Awan', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'POL 265', title: 'Political Anthropology', department: 'Political Science',
  },
  {
    code: 'POL 3012', title: 'Nations and Nationalism: From Theory to Practice', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Asma Ul-Husna Faiz', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'POL 3113', title: 'Political Islam: Ideology and Politics', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Taimur Rahman', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'POL 3119', title: 'Political Parties', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Umair Rasheed', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'POL 315', title: 'The Politics of Civil War', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Younis Sarwer', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'POL 320', title: 'Comparative Politics', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Hafiz Muhammad Salman Rafi', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Hafiz Muhammad Salman Rafi', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'POL 328', title: 'Politics of Pakistan', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Asma Ul-Husna Faiz', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'POL 355', title: 'Politics of Water', department: 'Political Science',
  },
  {
    code: 'POL 364', title: 'Quantitative Research Method', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Mohammad Hamza Iftikhar', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'POL 365', title: 'Gender, Nationalism, and Politics: Unpacking media master narratives in South Asia', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Maria Amir', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'POL 373', title: 'State and Sovereignty', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Shahab Ud Din Ahmad', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'POL 378', title: 'The Politics of Resources', department: 'Political Science',
  },
  {
    code: 'POL 388', title: 'Capitalism and Living Planet', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Ateeb Ahmed', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'POL 4112', title: 'Political Leadership', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Mohammad Waseem', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'POL 452', title: 'Refugee Law and Migration', department: 'Political Science',
  },
  {
    code: 'POL 466', title: 'Anthropology of the Police and Policing', department: 'Political Science',
  },
  {
    code: 'POL 467', title: 'Ethics of Work and Labor', department: 'Political Science',
  },
  {
    code: 'POL 468', title: 'The Middle East in Global Politics', credits: 4, department: 'Political Science',
    sections: [
      { id: 'S1', instructor: 'Mohammad Hamza Iftikhar', meets: 'Tue & Thu, 2:30 PM - 4:20 PM' },
    ],
  },

  // Psychology
  {
    code: 'PSY 100', title: 'Introduction to psychology and human behavior', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Arman Ashraf', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Yasser Hashmi', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
      { id: 'S3', instructor: 'Natasha Sohail Barlas', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'PSY 220', title: 'Psychopathology', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Muhammad Azam Khalid', meets: 'Tue & Thu, 11:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'PSY 232', title: 'Theories of Personality', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Imran Rashid', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'PSY 300', title: 'Social Psychology', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Imran Rashid', meets: 'Mon & Wed, 11:30 AM - 1:20 PM' },
    ],
  },
  {
    code: 'PSY 3002', title: 'Philosophy of Psychology', department: 'Psychology',
  },
  {
    code: 'PSY 309', title: 'Human Memory', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Yasser Hashmi', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'PSY 315', title: 'Memoirs of Madness', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Humair Yusuf', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'PSY 316', title: 'Mind Matters: The Psychology of Intelligence and AI', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Natasha Sohail Barlas & Suleman Shahid', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'PSY 325', title: 'Positive Psychology and The Pursuit of Happiness', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Arman Ashraf', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'PSY 332', title: 'Agency and Culture', credits: 4, department: 'Psychology',
    sections: [
      { id: 'S1', instructor: 'Ahmed Asad', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },

  // Religion
  {
    code: 'REL 218', title: 'Work as Sacred: Career, Passion, and the Good Life', credits: 4, department: 'Religion',
    sections: [
      { id: 'S1', instructor: 'Mian Muhammad Nauman Faizi', meets: 'Mon & Wed, 1:00 PM - 2:50 PM' },
    ],
  },
  {
    code: 'REL 219', title: 'Islamic Legal Theory', department: 'Religion',
  },
  {
    code: 'REL 237', title: 'A Survey of Persian Classics', department: 'Religion',
  },
  {
    code: 'REL 316', title: 'Progress and its Discontents', department: 'Religion',
  },
  {
    code: 'REL 332', title: 'What is "Islamic" history?', credits: 4, department: 'Religion',
    sections: [
      { id: 'S1', instructor: 'Irfan Moeen Khan', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
    ],
  },

  // Science
  {
    code: 'SCI 203', title: 'Air Pollution', credits: 3, department: 'Science',
    sections: [
      { id: 'S1', instructor: 'Shahana Khurshid', meets: 'Tue & Thu, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'SCI 205', title: 'Modeling the Environment', credits: 3, department: 'Science',
    sections: [
      { id: 'S1', instructor: 'Talha Manzoor', meets: 'Tue & Thu, 10:30 AM - 11:45 AM' },
    ],
  },
  {
    code: 'SCI 210', title: 'Energy and Information', credits: 3, department: 'Science',
    sections: [
      { id: 'S1', instructor: 'Aeysha Khalique & Walther Schwarzacher', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'SCI 305', title: 'Computational Methods', department: 'Science',
  },
  {
    code: 'SCP 501', title: 'Research Methods in the Social Sciences', credits: 3, department: 'Science',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Dominic William Esler & 2 others', meets: 'Tue, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'SCP 513', title: 'Society, Politics, and Education', credits: 3, department: 'Science',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Tania Saeed', meets: 'Wed, 11:00 AM - 1:50 PM' },
    ],
  },
  {
    code: 'SCP 542', title: 'Nature and Society', credits: 3, department: 'Science',
    sections: [
      { id: 'M1', component: 'Seminar', instructor: 'Ali Nobil Ahmad & Waqar Zaidi', meets: 'Mon, 10:00 AM - 12:50 PM' },
    ],
  },

  // Supply Chain Management
  {
    code: 'SCRM 6201', title: 'Logistics Management', credits: 3, department: 'Supply Chain Management',
    sections: [
      { id: 'S1', instructor: 'Sheikh Attique Ur Rehman & Tabjeel Ashraf', meets: 'Fri, Sat, Sun, 8:30 AM - 10:30 AM' },
    ],
  },
  {
    code: 'SCRM 6202', title: 'Supply Management', credits: 3, department: 'Supply Chain Management',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shakeel Sadiq Jajja & Raja Usman Khalid', meets: 'Fri, Sat, Sun, 2:00 PM - 4:00 PM' },
    ],
  },
  {
    code: 'SCRM 6301', title: 'Retailing Strategy and Operations', credits: 3, department: 'Supply Chain Management',
    sections: [
      { id: 'S1', instructor: 'Mahira Ilyas', meets: 'Fri, Sat, Sun, 4:30 PM - 6:30 PM' },
    ],
  },

  // Sociology
  {
    code: 'SOC 100', title: 'Introduction to Sociology', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Amen Jaffer', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
      { id: 'S2', instructor: 'Umair Javed', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'SOC 244', title: 'Language, Culture, and Society', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Aftab Nasir', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'SOC 265', title: 'Introduction to Gender and Sexuality Studies', credits: 4, department: 'Sociology',
  },
  {
    code: 'SOC 271', title: 'Deviance and Social Control', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Amen Jaffer', meets: 'Tue & Thu, 4:30 PM - 6:20 PM' },
    ],
  },
  {
    code: 'SOC 283', title: 'Urban Infrastructure and Services', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Fizzah Sajjad', meets: 'Mon & Wed, 3:00 PM - 4:50 PM' },
    ],
  },
  {
    code: 'SOC 320', title: 'Quantitative Research Methods', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Maryam Ibrahim', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'SOC 324', title: 'Environmentalism and Development', department: 'Sociology',
  },
  {
    code: 'SOC 334', title: 'The Informal Economy', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Umair Javed', meets: 'Mon & Wed, 10:00 AM - 11:50 AM' },
    ],
  },
  {
    code: 'SOC 346', title: 'The Politics of Resources', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Ali Nobil Ahmad', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'SOC 363', title: 'Feminist Theory', department: 'Sociology',
  },
  {
    code: 'SOC 383', title: 'Racism, Migration and Displacement', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Ali Nobil Ahmad', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'SOC 384', title: 'Urban Transformations in the Global South', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Fizzah Sajjad', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
    ],
  },
  {
    code: 'SOC 385', title: 'Introduction to Mobilities Studies', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Maryam Altaf', meets: 'Mon & Wed, 4:30 PM - 6:20 PM' },
    ],
  },
  {
    code: 'SOC 483', title: 'Gender and the City in the Global South', credits: 4, department: 'Sociology',
    sections: [
      { id: 'S1', instructor: 'Maryam Altaf', meets: 'Mon & Wed, 9:00 AM - 10:50 AM' },
    ],
  },

  // Social Sciences
  {
    code: 'SS 100', title: 'Writing and Communication', credits: 4, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Syeda Habibah Hussain Rizvi', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
      { id: 'S2', instructor: 'Mahrukh Baig', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S3', instructor: 'Syeda Habibah Hussain Rizvi', meets: 'Tue & Thu, 10:30 AM - 12:20 PM' },
      { id: 'S4', instructor: 'Hajra Ikram Butt', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
      { id: 'S5', instructor: 'Afsheen Salahuddin', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
      { id: 'S6', instructor: 'Younis Bin Azeem', meets: 'Tue & Thu, 9:00 AM - 10:50 AM' },
      { id: 'S7', instructor: 'Aamna Khalid', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
      { id: 'S8', instructor: 'Syed Javed Nazir', meets: 'Tue & Thu, 10:00 AM - 11:50 AM' },
      { id: 'S9', instructor: 'Huda Imtiaz', meets: 'Mon & Wed, 11:00 AM - 12:50 PM' },
      { id: 'S10', instructor: 'Sana Mohsin', meets: 'Tue & Thu, 12:00 PM - 1:50 PM' },
      { id: 'S11', instructor: 'Farhana Shahzad', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
      { id: 'S12', instructor: 'Zoya Mirza', meets: 'Mon & Wed, 9:30 AM - 11:20 AM' },
      { id: 'S13', instructor: 'Anam Hassan', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
      { id: 'S14', instructor: 'Huda Imtiaz', meets: 'Tue & Thu, 1:00 PM - 2:50 PM' },
      { id: 'S15', instructor: 'Zainab Sattar', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
      { id: 'S16', instructor: 'Mahrukh Baig', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
      { id: 'S17', instructor: 'Sheikh Taha Munir', meets: 'Tue & Thu, 8:00 AM - 9:50 AM' },
      { id: 'S18', instructor: 'Sana Mohsin', meets: 'Mon & Wed, 12:00 PM - 1:50 PM' },
      { id: 'S19', instructor: 'Sheikh Taha Munir', meets: 'Mon & Wed, 8:00 AM - 9:50 AM' },
      { id: 'S20', instructor: 'Uzma Safdar', meets: 'Mon & Wed, 9:00 AM - 10:50 AM' },
      { id: 'S21', instructor: 'Furrha Ahsan', meets: 'Tue & Thu, 4:30 PM - 6:20 PM' },
      { id: 'S22', instructor: 'Farhana Shahzad', meets: 'Tue & Thu, 2:00 PM - 3:50 PM' },
      { id: 'S23', instructor: 'Aqib Ali', meets: 'Tue & Thu, 4:00 PM - 5:50 PM' },
      { id: 'S24', instructor: 'Younis Bin Azeem', meets: 'Tue & Thu, 11:00 AM - 12:50 PM' },
      { id: 'S25', instructor: 'Younis Bin Azeem', meets: 'Mon & Wed, 11:00 AM - 12:50 PM' },
      { id: 'S26', instructor: 'Maria Amir', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'SS 101', title: 'Islamic Studies', credits: 2, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Baqar Hassan Syed', meets: 'Tue, 1:00 PM - 2:50 PM' },
      { id: 'S2', instructor: 'Aurangzeb Haneef', meets: 'Fri, 4:00 PM - 5:50 PM' },
      { id: 'S3', instructor: 'Irfan Moeen Khan', meets: 'Fri, 10:00 AM - 11:50 AM' },
      { id: 'S4', instructor: 'Aurangzeb Haneef', meets: 'Fri, 8:00 AM - 9:50 AM' },
      { id: 'S5', instructor: 'Asif Iftikhar', meets: 'Mon, 8:00 AM - 9:50 AM' },
      { id: 'S6', instructor: 'Essam Fahim', meets: 'Fri, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'SS 102', title: 'Pakistan Studies: Culture and Heritage', credits: 2, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Hafsa Omar Khawaja', meets: 'Mon, 8:00 AM - 9:50 AM' },
      { id: 'S2', instructor: 'Faaria Khan', meets: 'Fri, 4:00 PM - 5:50 PM' },
      { id: 'S3', instructor: 'Manahil Raza', meets: 'Fri, 2:00 PM - 3:50 PM' },
      { id: 'S4', instructor: 'Faaria Khan', meets: 'Tue, 10:00 AM - 11:50 AM' },
      { id: 'S5', instructor: 'Manahil Raza', meets: 'Fri, 8:00 AM - 9:50 AM' },
      { id: 'S6', instructor: 'Faaria Khan', meets: 'Thu, 8:00 AM - 9:50 AM' },
      { id: 'S7', instructor: 'Manahil Raza', meets: 'Thu, 10:00 AM - 11:50 AM' },
      { id: 'S8', instructor: 'Faaria Khan', meets: 'Fri, 11:00 AM - 12:50 PM' },
      { id: 'S9', instructor: 'Manahil Raza', meets: 'Tue, 8:00 AM - 9:50 AM' },
    ],
  },
  {
    code: 'SS 104', title: 'Understanding the Quran', credits: 1, department: 'Social Sciences',
    sections: [
      { id: 'L1', component: 'Lab', instructor: 'Asif Iftikhar', meets: 'Fri, 8:00 AM - 10:50 AM' },
    ],
  },
  {
    code: 'SS 1312', title: 'Fundamentals of Raag and Taal [Vocal and Flute]', credits: 4, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Muhammad Hanif', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
      { id: 'S2', instructor: 'Muhammad Hanif', meets: 'Mon & Wed, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'SS 187', title: 'Applied Statistics for Humanities', credits: 4, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Muhammad Salaar Arif Khan', meets: 'Tue & Thu, 1:30 PM - 3:20 PM' },
    ],
  },
  {
    code: 'SS 189', title: 'Data Literacy', credits: 4, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Aneeqa Mazhar Wattoo & 3 others', meets: 'Mon & Fri, 4:00 PM - 5:50 PM' },
    ],
  },
  {
    code: 'SS 233', title: 'Media Writing', credits: 4, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Syed Javed Nazir', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },
  {
    code: 'SS 3302', title: 'Professional Communication Skills', credits: 4, department: 'Social Sciences',
    sections: [
      { id: 'S1', instructor: 'Aamna Khalid', meets: 'Mon & Wed, 2:00 PM - 3:50 PM' },
    ],
  },

  // Science & Engineering
  {
    code: 'SSE 101', title: 'SSE Tutorials', credits: 0.5, department: 'Science & Engineering',
    sections: [
      { id: 'S1', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S2', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S3', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S4', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S5', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S6', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S7', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S8', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S9', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S10', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S11', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S12', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S13', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S14', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S15', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S16', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S17', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S18', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S19', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S20', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S21', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S22', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S23', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S24', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S25', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S26', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S27', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S28', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S29', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S30', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S31', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S32', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S33', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S34', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S35', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S36', meets: 'Fri, 10:00 AM - 12:50 PM' },
      { id: 'S37', meets: 'Fri, 10:00 AM - 12:50 PM' },
    ],
  },
  {
    code: 'SSE 512', title: 'Technology Entrepreneurship - From Lab to Market', credits: 3, department: 'Science & Engineering',
    sections: [
      { id: 'S1', instructor: 'Jazib Zahir & Walther Schwarzacher', meets: 'Tue & Thu, 11:00 AM - 12:15 PM' },
    ],
  },

  // Social Work
  {
    code: 'SWR 102', title: 'Swimming for Beginners', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Chaudhary Abdul Aziz & Muhammad Haider Awan', meets: 'Tue & Thu, 10:00 AM - 11:15 AM' },
      { id: 'P2', component: 'Project', instructor: 'Bashir Khalida & Rabia Yasin', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
      { id: 'P3', component: 'Project', instructor: 'Azmat Ullah & Rashid Ahmad', meets: 'Tue & Thu, 2:00 PM - 3:15 PM' },
      { id: 'P4', component: 'Project', instructor: 'Kausar Farooq & Shahmira Ashfaq', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
      { id: 'P5', component: 'Project', instructor: 'Bashir Khalida & Rabia Yasin', meets: 'Tue & Thu, 12:00 PM - 1:15 PM' },
      { id: 'P6', component: 'Project', instructor: 'Chaudhary Abdul Aziz & Muhammad Haider Awan', meets: 'Mon & Wed, 12:00 PM - 1:15 PM' },
      { id: 'P7', component: 'Project', instructor: 'Kausar Farooq & Shahmira Ashfaq', meets: 'Mon & Wed, 2:00 PM - 3:15 PM' },
      { id: 'P8', component: 'Project', instructor: 'Azmat Ullah & Rashid Ahmad', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'SWR 103', title: 'Strength Training and Conditioning for Beginners', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Muhammad Bilal Iqbal Khan', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
      { id: 'P2', component: 'Project', instructor: 'Haider Ali', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
      { id: 'P3', component: 'Project', instructor: 'Muhammad Shakeel', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
      { id: 'P4', component: 'Project', instructor: 'Kanwal Yousaf', meets: 'Mon & Wed, 10:00 AM - 11:15 AM' },
      { id: 'P5', component: 'Project', instructor: 'Aruba Naz', meets: 'Tue & Thu, 11:30 AM - 12:45 PM' },
      { id: 'P6', component: 'Project', instructor: 'Shabana Kausar', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'SWR 104', title: 'Basketball for beginners', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Mohsin Riaz', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },
  {
    code: 'SWR 105', title: 'Walk, Jog and Stretch for Fitness', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Babar Asad Khan', meets: 'Mon & Wed, 3:30 PM - 4:45 PM' },
    ],
  },
  {
    code: 'SWR 106', title: 'Squash for Beginners Course', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Qaisar Sarwar', meets: 'Mon & Wed, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'SWR 107', title: 'Badminton for Beginner Single and Doubles', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Muhammad Adnan', meets: 'Tue & Thu, 4:00 PM - 5:15 PM' },
    ],
  },
  {
    code: 'SWR 108', title: 'Volleyball for Beginners Course', credits: 1, department: 'Social Work',
    sections: [
      { id: 'P1', component: 'Project', instructor: 'Muhammad Imran', meets: 'Mon & Wed, 5:00 PM - 6:15 PM' },
    ],
  },

  // Technology Management
  {
    code: 'TME 6101', title: 'Tech-Entrepreneurship', credits: 3, department: 'Technology Management',
    sections: [
      { id: 'S1', instructor: 'Muhammad Shehryar Shahid', meets: 'Fri, Sat, Sun, 4:15 PM - 6:15 PM' },
    ],
  },
  {
    code: 'TME 6102', title: 'Business Venture Planning', credits: 3, department: 'Technology Management',
    sections: [
      { id: 'S1', instructor: 'Bushra Naqvi & Shezeen Salim Hemani', meets: 'Fri, Sat, Sun, 2:00 PM - 4:00 PM' },
    ],
  },
  {
    code: 'TME 6201', title: 'Technology, Design and Innovation Management', credits: 3, department: 'Technology Management',
    sections: [
      { id: 'S1', instructor: 'Salma Zaman & Sheikh Badar Khushnood', meets: 'Fri, Sat, Sun, 8:30 AM - 10:30 AM' },
    ],
  },
  {
    code: 'TME 6202', title: 'Technology and Operations Management', credits: 3, department: 'Technology Management',
    sections: [
      { id: 'S1', instructor: 'Raja Usman Khalid', meets: 'Fri, Sat, Sun, 10:45 AM - 12:45 PM' },
    ],
  },

];
