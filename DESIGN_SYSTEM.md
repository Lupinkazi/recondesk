# ReconDesk design system

Run `npm run dev`. The root shows Overview. Open `/?page=new` for New Reconciliation or `/?preview=design-system` for the showcase. Select the showcase wordmark or open `/?welcome` for the original welcome page. Preview edits are local to mounted examples, not saved.

## Foundations

Tailwind 4 loads through Vite. [Global CSS](src/styles/index.css) loads local Inter Variable, then [component styles and tokens](src/styles/ui.css). Keep [showcase layout](src/styles/preview.css) separate from the library.

| CSS variable | Light value | Use |
| --- | --- | --- |
| --primary | #2563EB | Primary actions, focus |
| --primary-hover | #1D4ED8 | Hover, emphasized blue text |
| --text | #0F172A | Main text |
| --secondary-text | #64748B | Supporting text on white |
| --page | #F8FAFC | Page canvas |
| --surface | #FFFFFF | Cards and controls |
| --border | #E2E8F0 | Dividers and card outlines |
| --success | #16A34A | Positive status |
| --warning | #D97706 | Caution |
| --danger | #DC2626 | Errors and destructive actions |
| --info | #0284C7 | Information |

Use status colors for accents. Badges and alerts pair tinted surfaces with darker text. Use --subtle for secondary copy on the page and --control-border for editable fields.

### Typography

Inter Variable, Segoe UI, Aptos, system-ui, sans-serif. Choose heading levels by document structure, then apply classes independently.

| Class | Size / line height (px) | Weight |
| --- | --- | --- |
| display | 40 / 48 | 700 |
| page-title | 32 / 40 | 700 |
| section-heading | 18 / 24 | 650 |
| card-heading | 16 / 24 | 600 |
| body | 14 / 20 | 400 |
| small | 13 / 20 | 400 |
| label | 14 / 20 | 550 |
| caption | 12 / 16 | 400 |

### Spacing

Use a 4px unit. Use 8px within fields, 12px between related controls and 20px between groups. Page padding is 32px; card content uses 24px. Both reduce to 16px at 640px and below. Controls use 8px radii and cards use 12px. Prefer borders over shadows.

## Component inventory

Import named exports from [components/ui](src/components/ui/index.ts). See [Preview](src/app/Preview.tsx) for runnable examples.

- Button: primary (default), secondary, outline, ghost, danger. Sizes sm, md (default), lg. Native disabled and loading states.
- Input and Select: label, helperText, error, disabled and native callbacks. Select accepts options with unique string values, labels and optional disabled flags.
- Checkbox: label plus native checked/onChange or defaultChecked.
- Badge: neutral, success, warning, danger, information.
- Alert: information, success, warning, error.
- Card, CardHeader, CardContent, CardFooter and Separator group related content.
- Table, TableHeader, TableBody, TableRow, TableHead and TableCell retain native table semantics. The wrapper scrolls horizontally.
- EmptyState: icon, title, description and optional action.

## Examples

```tsx
import { useState } from 'react'
import { Button, Card, CardContent, CardFooter, Input, Badge } from './components/ui'

export function NameExample() {
  const [name, setName] = useState('')
  return (
    <Card>
      <CardContent>
        <Input label="Name" value={name} onChange={e => setName(e.target.value)}
          helperText="Use a short name." error={name.length > 40 ? 'Use 40 characters or fewer.' : undefined} />
      </CardContent>
      <CardFooter>
        <Button variant="outline" disabled={!name} onClick={() => setName('')}>Clear</Button>
        <Badge>{name.length} characters</Badge>
      </CardFooter>
    </Card>
  )
}
```

```tsx
<Select label="View" defaultValue="all" options={[{ value: 'all', label: 'All items' }]} />
<Checkbox label="Show descriptions" defaultChecked />
<Alert variant="warning">Resetting clears your edits.</Alert>
```

## Accessibility

- Keep visible labels. Never substitute placeholders. Fields associate helper or error text with the control; an error takes precedence.
- Preserve focus outlines and logical keyboard order. Buttons default to type="button"; use type="submit" explicitly. Keep meaningful text during loading.
- Pair status colors with words. Use error alerts for urgent messages only. Target 4.5:1 for normal text and 3:1 for large text and essential control boundaries.
- Give tables a caption or accessible name. TableHead defaults to column scope; use scope="row" for row headers.
- Keep decorative icons hidden from assistive technology. Respect reduced motion and verify narrow layouts without page-level horizontal scrolling.


## Public product surface

Use local Inter, blue actions, slate text and a single live statement comparison. Paired entries use tabular digits and text plus symbols, never color alone. Responsive navigation collapses at 940 px. Honor system dark and forced colors, avoid required motion, and keep keyboard focus visible. Preview the live layout on /product.html and the standalone demo at /guide/demo/.
