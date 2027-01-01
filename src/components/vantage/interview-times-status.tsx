/** Shown in place of the time picker, so the booking step never disappears without a reason. */
export function InterviewTimesStatus({ needsBirthDate = false, loading, onRetry }: { needsBirthDate?: boolean; loading: boolean; onRetry: () => void }) {
  const action = "mt-2 min-h-[44px] font-semibold text-vantage-gold underline underline-offset-4";
  return (
    <div role="status" className="rounded-[10px] border border-vantage-gold/30 bg-vantage-gold/[0.08] p-3.5 text-[13.5px] leading-relaxed text-vantage-fog">
      {needsBirthDate ? (
        <>
          <p>Add your date of birth to see open interview times.</p>
          <button type="button" className={action}
            onClick={() => {
              const input = document.getElementById("date-of-birth");
              input?.scrollIntoView({ block: "center" });
              input?.focus({ preventScroll: true });
            }}>
            Add date of birth
          </button>
        </>
      ) : loading ? (
        <p>Loading open interview times…</p>
      ) : (
        <>
          <p>We couldn't find any open times right now. Try again, or finish your application and our team will reach out.</p>
          <button type="button" className={action} onClick={onRetry}>Try again</button>
        </>
      )}
    </div>
  );
}
