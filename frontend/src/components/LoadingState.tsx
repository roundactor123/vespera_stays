export const LoadingState = ({ onCancel }: { onCancel: () => void }) => (
  <section className="card note" aria-live="polite">
    <h2>Comparing rates</h2>
    <p><i className="dot" /> Checking Supplier A</p><p><i className="dot" /> Checking Supplier B</p>
    <button onClick={onCancel}>Cancel search</button>
  </section>
);
