import { useState, type ReactNode } from 'react'
import {
  Alert, Badge, Button, Card, CardContent, CardFooter, CardHeader, Checkbox, EmptyState,
  Input, Select, Separator, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../components/ui'
import '../styles/preview.css'

const paths = {
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  pointer: 'M4 3l6 17 3-7 7-3Z M13 13l7 7',
  tag: 'M3 3h9l9 9-9 9-9-9Z M8 8h.1',
  form: 'M4 4h16v16H4Z M8 9h8M8 13h5',
  alert: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8h.01M12 12v4',
  table: 'M3 4h18v16H3Z M3 10h18M3 15h18M10 10v10',
  inbox: 'M3 13l4-9h10l4 9v7H3Z M3 13h5l2 3h4l2-3h5',
  type: 'M4 8V4h16v4M12 4v16M8 20h8',
  palette: 'M12 3a9 9 0 1 0 0 18c4 0-2-6 4-6 8 0 6-12-4-12ZM7 11h.1M11 7h.1M16 9h.1',
}

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

function Panel({ title, icon, children }: { title: string; icon: keyof typeof paths; children: ReactNode }) {
  return (
    <Card>
      <CardHeader><h2 className="section-heading"><Icon name={icon} />{title}</h2></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const tabs = ['Overview', 'Foundations', 'Buttons & forms', 'Feedback', 'Data display']
const styles = ['Display', 'Page title', 'Section heading', 'Card heading', 'Body', 'Small', 'Label', 'Caption']

function Examples({ tab }: { tab: string }) {
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('alex@')
  const [example, setExample] = useState(false)
  const show = (category: string) => tab === 'Overview' || tab === category
  return (
    <div className="gallery">
      {(show(tabs[2]) || show(tabs[3])) && <div className="stack">
        {show(tabs[2]) && <Panel title="Buttons" icon="pointer">
          <h3>Variants</h3>
          <div className="samples">
            {(['primary', 'secondary', 'outline', 'ghost', 'danger'] as const).map(name =>
              <Button key={name} variant={name}
                onClick={() => setMessage(name[0].toUpperCase() + name.slice(1) + ' button pressed')}>{name[0].toUpperCase() + name.slice(1)}</Button>)}
          </div>
          <Separator />
          <h3>Sizes</h3>
          <div className="samples">
            {(['sm','md','lg'] as const).map((size, i) =>
              <Button key={size} size={size} onClick={() => setMessage(stylesForSize[i] + ' button pressed')}>{stylesForSize[i]}</Button>)}
          </div>
          <Separator />
          <h3>States</h3>
          <div className="samples">
            <Button disabled>Disabled</Button><Button loading>Loading</Button>
            <span role="status" className="small">{message}</span>
          </div>
        </Panel>}
        {show(tabs[3]) && <Panel title="Badges" icon="tag">
          <div className="samples">
            <Badge>Neutral</Badge><Badge variant="success">Success</Badge><Badge variant="warning">Warning</Badge>
            <Badge variant="danger">Danger</Badge><Badge variant="information">Info</Badge>
          </div>
        </Panel>}
      </div>}
      {show(tabs[2]) && <Panel title="Form controls" icon="form">
        <div className="fields">
          <Input label="Workspace name" placeholder="Enter workspace name" helperText="Choose a name you’ll recognize." />
          <Select label="Workspace type" defaultValue="" options={[
            { label: 'Select a type', value: '', disabled: true },
            { label: 'Personal', value: 'personal' }, { label: 'Team', value: 'team' },
          ]} />
          <Input label="Email address" type="email" value={email} onChange={event => setEmail(event.target.value)}
            error={/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? undefined : 'Enter a valid email address.'} />
          <Input label="Disabled input" disabled value="Not editable" />
          <Separator />
          <div><h3>Checkboxes</h3><div className="samples">
            <Checkbox label="Checked" defaultChecked /><Checkbox label="Unchecked" /><Checkbox label="Disabled" disabled />
          </div></div>
        </div>
      </Panel>}
      {show(tabs[3]) && <Panel title="Alerts" icon="alert">
        <div className="stack gap-3">
          <Alert>Preview changes stay on this page.</Alert>
          <Alert variant="success">The example passed validation.</Alert>
          <Alert variant="warning">Resetting clears your edits.</Alert>
          <Alert variant="error">A required field is missing.</Alert>
        </div>
      </Panel>}
      {show(tabs[4]) && <>
        <Panel title="Table" icon="table">
          <Table aria-label="Component inventory">
            <TableHeader><TableRow><TableHead>Component</TableHead><TableHead>Category</TableHead><TableHead>Element</TableHead></TableRow></TableHeader>
            <TableBody>{[['Button','Actions','button'],['Checkbox','Forms','input'],['Badge','Feedback','span'],['Separator','Layout','hr']].map(row =>
              <TableRow key={row[0]}>{row.map(cell => <TableCell key={cell}>{cell}</TableCell>)}</TableRow>)}</TableBody>
          </Table>
        </Panel>
        <Card>
          <CardHeader><h2 className="section-heading"><Icon name="inbox" />Empty state</h2></CardHeader>
          <CardContent>{example ? <p>Example note</p> :
            <EmptyState icon={<Icon name="inbox" />} title="No notes yet" description="Add a sample note to see the populated state."
              action={<Button variant="outline" onClick={() => setExample(true)}>Add sample note</Button>} />}</CardContent>
          {example && <CardFooter><Button variant="ghost" onClick={() => setExample(false)}>Remove note</Button></CardFooter>}
        </Card>
      </>}
      {show(tabs[1]) && <>
        <Panel title="Typography" icon="type">
          {styles.map(style => <p key={style} className={style.toLowerCase().replace(' ', '-') + ' mb-3'}>{style}</p>)}
        </Panel>
        <Panel title="Color tokens" icon="palette">
          <div className="swatches">{['primary','primary-hover','text','secondary-text','page','surface','border','success','warning','danger','info'].map(token =>
            <div key={token}><span style={{ background: 'var(--' + token + ')' }} />{token}</div>)}</div>
        </Panel>
      </>}
    </div>
  )
}

const stylesForSize = ['Small', 'Medium', 'Large']

export default function Preview() {
  const [tab, setTab] = useState(tabs[0])
  const [revision, setRevision] = useState(0)
  return (
    <div className="preview">
      <header className="mast"><div className="wrap">
        <a href="?welcome"><img src="/recondesk.svg" alt="" width="36" />ReconDesk</a>
        <span><Icon name="sun" />Light theme</span>
      </div></header>
      <main className="wrap">
        <div className="intro">
          <div><h1 className="page-title">Design system</h1>
            <p>Reusable components and visual foundations for ReconDesk.</p></div>
          <Button variant="outline" onClick={() => setRevision(revision + 1)}><Icon name="reset" />Reset preview</Button>
        </div>
        <div className="filters" role="group" aria-label="Filter examples">
          {tabs.map(name => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}
        </div>
        <Examples key={revision} tab={tab} />
      </main>
    </div>
  )
}

