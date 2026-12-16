import { useEffect, useRef, useState } from 'react';

export default function AIReportAssessment({
  result,
  onApply,
  onDismiss,
  categories,
  currentCategory,
  originalDescription,
}) {
  const dialogRef = useRef(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;

    if (result?.assessment && dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) dialog.close();
    };
  }, [result]);

  if (!result?.assessment) return null;

  const a = result.assessment;

  const isFallback =
    result.assessment_method === 'rule_based' ||
    result.model === 'pulsecity/rule-based-v1';

  const aliases = {
    unsafe_structure: 'structural',
    erosion_landslide:
      currentCategory === 'landslide' ? 'landslide' : 'erosion',
  };

  const suggestedCategory =
    isFallback && a.category === 'other'
      ? currentCategory
      : aliases[a.category] || a.category;

  const category = categories.find(
    c => c.id === suggestedCategory
  );

  const cleanedDescription = originalDescription
    .trim()
    .replace(/[ \t]+/g, ' ');

  const formattedDescription = cleanedDescription
    ? cleanedDescription.charAt(0).toUpperCase() +
      cleanedDescription.slice(1) +
      (/[.!?]$/.test(cleanedDescription) ? '' : '.')
    : '';

  const description = isFallback
    ? formattedDescription
    : a.summary || originalDescription;

  async function copyValue(label, value) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied('Copy unavailable');
    }
  }

  const fields = [
    {
      label: 'Suggested title',
      value: a.title,
    },
    {
      label: 'Suggested category',
      value: category?.label || 'Keep selected category',
    },
    {
      label: isFallback
        ? 'Formatted report draft'
        : 'Improved description',
      value: description,
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      className="pc-ai-dialog"
      aria-labelledby="pc-ai-heading"
      onCancel={e => {
        e.preventDefault();
        onDismiss();
      }}
    >
      <div className="pc-ai-header">
        <div>
          <span className="pc-ai-eyebrow">
            {isFallback ? 'PRELIMINARY GUIDANCE' : 'AI ASSISTANT'}
          </span>

          <h2 id="pc-ai-heading">Improve your report</h2>
        </div>

        <button
          type="button"
          className="pc-ai-close"
          aria-label="Close assessment"
          onClick={onDismiss}
        >
          ×
        </button>
      </div>

      <div className="pc-ai-body">

        <p className="pc-ai-intro">
          Review these suggestions to make your report
          clearer and easier to investigate.
        </p>

        {isFallback && (
          <div className="pc-ai-notice">
            Full AI rewriting is temporarily unavailable. These suggestions
            use basic text screening. Photos have not
            been analysed.
          </div>
        )}

        {fields.map(field => (
          <div className="pc-ai-field" key={field.label}>
            <div className="pc-ai-field-header">
              <strong>{field.label}</strong>

              <button
                type="button"
                className="pc-ai-copy"
                aria-label={`Copy ${field.label}`}
                title={`Copy ${field.label}`}
                onClick={() =>
                  copyValue(field.label, field.value)
                }
              >
                {copied === field.label ? '✓' : (
                  <svg width="17" height="17"
                    viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="1.6">
                    <rect x="8" y="8" width="12"
                      height="12" rx="2" />
                    <path d="M16 8V6a2 2 0 0 0-2-2H6
                      a2 2 0 0 0-2 2v8
                      a2 2 0 0 0 2 2h2" />
                  </svg>
                )}
              </button>
            </div>

            <div className="pc-ai-value">
              {field.value}
            </div>
          </div>
        ))}

        <div className="pc-ai-missing">
          <h3>Make your report more helpful</h3>

          <p>Add any of these details you can confirm before submitting your report:</p>

          <ul>
            {(a.missing_information || []).map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>

        <p className="pc-ai-disclaimer">
          Review all suggestions for accuracy.
          Do not add information you cannot confirm.
        </p>

        <span role="status" className="pc-ai-sr-only">
          {copied ? `${copied} copied` : ''}
        </span>
      </div>

      <div className="pc-ai-actions">
        <button
          type="button"
          className="pc-ai-dismiss"
          onClick={onDismiss}
        >
          Dismiss
        </button>

        <button
          type="button"
          className="pc-ai-apply"
          onClick={() => onApply({
            title: a.title,
            category: category?.id || currentCategory,
            description,
          })}
        >
          {isFallback ? 'Use suggestions' : 'Use analysis'}
        </button>
      </div>
    </dialog>
  );
}
