export default function ArchivedBaseResumeList({ onDelete, resumes }) {
  if (!resumes.length) return null;

  return (
    <section aria-labelledby="archived-base-resumes-heading" className="min-w-0">
      <div className="border-b border-slate/20 pb-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-slate">
          CV library / previous bases
        </p>
        <h2 className="mt-2 font-mono text-xl font-semibold" id="archived-base-resumes-heading">
          Archived base CVs
        </h2>
        <p className="mt-2 text-xs leading-5 text-slate">
          Replaced base CVs are kept as sources for earlier analyses. Deleting one may prevent an
          unfinished analysis from being saved.
        </p>
      </div>
      <ul aria-label="Archived base CVs" className="mt-1">
        {resumes.map((resume) => (
          <li
            className="flex flex-wrap items-center justify-between gap-3 border-b border-slate/15 py-4"
            key={resume.id}
          >
            <p className="min-w-0 break-words font-mono text-xs font-medium">{resume.fileName}</p>
            <button
              className="inline-flex min-h-11 items-center px-2 font-mono text-[10px] text-gap-text underline underline-offset-4"
              onClick={() => onDelete(resume)}
              type="button"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
