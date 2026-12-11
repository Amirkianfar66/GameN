import { ideaGroup, ideaStatus, ideaStatuses, type parseBoard } from '../model.mjs';

type Card = ReturnType<typeof parseBoard>['nodes'][number];

export default function IdeaTable({ nodes, onEdit, onStatus }: {
  nodes: Card[];
  onEdit: (id: string) => void;
  onStatus: (id: string, value: string) => void;
}) {
  const groups = new Map<string, Card[]>();
  for (const node of nodes) {
    const name = ideaGroup(node) || 'Other ideas';
    const entries = groups.get(name) || [];
    entries.push(node);
    groups.set(name, entries);
  }
  return <section className="decision-reader idea-register" aria-labelledby="idea-register-title">
    <h2 id="idea-register-title">Development Ideas</h2>
    {groups.size ? <table aria-labelledby="idea-register-title">
      <thead><tr><th scope="col">Idea</th><th scope="col">Status</th></tr></thead>
      {Array.from(groups).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([name, cards]) =>
        <tbody key={name}>
          <tr className="idea-group"><th scope="rowgroup" colSpan={2}>{name}</th></tr>
          {cards.map(node => {
            const { title, summary } = node.content;
            const tableDescription = node.content.fields.find(field => field.id === 'studio-idea-description')?.value;
            const description = node.source?.summary === summary && tableDescription ? tableDescription : summary;
            const status = ideaStatus(node);
            return <tr key={node.id}>
              <th scope="row">
                <button className="idea-title" onClick={() => onEdit(node.id)}>{title}</button>
                <p>{description}</p>
              </th>
              <td><select aria-label={`Status for ${title}`} data-status={status}
                value={status} onChange={event => onStatus(node.id, event.target.value)}>
                {ideaStatuses.map(value => <option key={value} value={value}>{value}</option>)}
              </select></td>
            </tr>;
          })}
        </tbody>
      )}
    </table> : <p>No ideas match these filters.</p>}
  </section>;
}
