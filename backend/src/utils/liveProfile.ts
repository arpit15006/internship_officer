/**
 * An application form is a snapshot, but students keep their profile up to
 * date (Student portal → Profile). When the profile has been edited AFTER the
 * application was submitted, the officer should see — and the application PDF
 * should print — the current values. The stored form is never rewritten.
 *
 * Name, enrollment number and email are not editable on the profile and are
 * never overlaid.
 */
type Doc = Record<string, unknown>;

/** True when the student saved their profile after this application was submitted. */
export function profileChangedSince(student: Doc | null | undefined, submittedAt: unknown): boolean {
  const updated = typeof student?.updatedAt === 'string' ? student.updatedAt : '';
  const submitted = typeof submittedAt === 'string' ? submittedAt : '';
  return !!updated && !!submitted && updated > submitted; // ISO strings sort chronologically
}

/** The application's form data with any newer profile values laid over it. */
export function liveFormData(formData: unknown, student: Doc | null | undefined, submittedAt: unknown): Doc {
  const fd: Doc = { ...((formData as Doc) || {}) };
  if (!student || !profileChangedSince(student, submittedAt)) return fd;

  const str = (formKey: string, v: unknown) => {
    if (typeof v === 'string' && v.trim()) fd[formKey] = v.trim();
  };
  // Numbers: 0 means "not filled" on the profile, except for backlogs.
  const num = (formKey: string, v: unknown, zeroIsReal = false) => {
    if (v === null || v === undefined || v === '') return;
    const n = Number(v);
    if (Number.isFinite(n) && (zeroIsReal || n > 0)) fd[formKey] = n;
  };

  str('contact', student.contactNumber);
  str('presentAddress', student.address);
  str('fatherName', student.fatherName);
  str('motherName', student.motherName);
  str('dateOfBirth', student.dateOfBirth);
  str('gender', student.gender);
  str('degree', student.degree);
  str('passingYear', student.passingYear);
  num('cgpa', student.cgpa);
  num('attendance', student.attendance);
  num('semester', student.semester);
  num('backlogs', student.backlogs, true);
  const spi = student.spiScores as Doc | undefined;
  if (spi && typeof spi === 'object' && Object.keys(spi).length) fd.spiScores = { ...((fd.spiScores as Doc) || {}), ...spi };
  if (Array.isArray(student.languages) && student.languages.length) fd.languagesKnown = student.languages.join(', ');
  return fd;
}
