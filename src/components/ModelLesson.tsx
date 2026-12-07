import { Fragment } from 'react';
import { ArrowRight } from 'lucide-react';
import { MODEL_LESSONS } from '../registries/academy/modelLessons';

export function ModelLesson({ modelId }: { modelId: string }) {
  const lesson = MODEL_LESSONS[modelId];
  if (!lesson) return null;

  return (
    <section aria-labelledby="model-lesson-question" className="terminal-card terminal-lesson px-4 py-5 font-sans sm:px-6 sm:py-6">
      <h2 id="model-lesson-question" className="max-w-2xl text-xl font-semibold leading-tight text-white sm:text-3xl">
        {lesson.question}
      </h2>
      <div className="mt-5 grid items-stretch gap-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-3">
        {lesson.cases.map(([label, detail], index) => (
          <Fragment key={label}>
            {index === 1 && (
              <ArrowRight aria-hidden="true" size={18} className="terminal-lesson__accent mx-auto rotate-90 self-center sm:rotate-0" />
            )}
            <div className="terminal-lesson__case rounded-lg border p-4">
              <h3 className="terminal-lesson__accent text-sm font-semibold">{label}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{detail}</p>
            </div>
          </Fragment>
        ))}
      </div>
      <p className="terminal-lesson__takeaway mt-5 border-l-2 pl-3 text-sm leading-relaxed text-slate-200">
        {lesson.takeaway}
      </p>
    </section>
  );
}
