// Multinomial Naive Bayes. Each class has the same prior.
const examples = {
  trend:
    "trend change growth rising falling increasing decreasing direction evolution time",
  correlation:
    "correlation correlate correlated relationship association pearson related",
  summary:
    "summary summarize describe overview statistics stats average mean median range minimum maximum min max typical distinct unique mode",
  missing:
    "missing missingness empty blanks blank holes gaps nulls null incomplete absent unavailable completeness filled missing",
  distribution:
    "distribution frequencies frequency common frequent popular counts breakdown proportions histogram top repeated categories spread skew",
  chart:
    "chart graph plot visualize visualise visualization visualisation display diagram recommend chart type bar scatter line",
  sql: "sql query select statement database group order clause syntax generate query",
  report:
    "report narrative write findings insights brief paragraph conclusion explain results executive takeaway describe findings",
};
type Intent = keyof typeof examples;
const tokens = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];
const vocabulary = new Set(tokens(Object.values(examples).join(" ")));
const model = Object.entries(examples).map(([label, s]) => {
  const words = tokens(s);
  const weights = new Map(
    [...vocabulary].map((word) => [
      word,
      Math.log(
        (1 + words.filter((w) => w === word).length) /
          (words.length + vocabulary.size),
      ),
    ]),
  );
  return { label: label as Intent, weights };
});
export function classify(question: string) {
  if (
    /\b(cause|caused|causation|why|predict|tomorrow|forecast|recommend stocks)\b/i.test(
      question,
    )
  )
    return null;
  const x = tokens(question).filter((w) => vocabulary.has(w));
  const scores = model
    .map(({ label, weights }) => ({
      label,
      score: x.reduce((sum, w) => sum + weights.get(w)!, 0),
    }))
    .sort((a, b) => b.score - a.score);
  return scores[0].score - scores[1].score > 0.15 ? scores[0].label : null;
}
