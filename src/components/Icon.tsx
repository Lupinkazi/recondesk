const paths = {
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  new: 'M12 8v8M8 12h8M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0',
  plus: 'M12 5v14M5 12h14',
  files: 'M8 3h8l4 4v11H8zM15 3v5h5M4 7v14h12',
  clients: 'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6',
  reports: 'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  settings: 'M10 2h4l.7 2.6 2 .9 2.5-1 2 3.5-2 2v4l2 2-2 3.5-2.5-1-2 .9L14 22h-4l-.7-2.6-2-.9-2.5 1-2-3.5 2-2v-4l-2-2 2-3.5 2.5 1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z M8.5 12l2.5 2.5 5-5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M19 5 5 19',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.4 9a2.7 2.7 0 1 1 4.2 2.3Q12 12 12 14M12 17h.01',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 14v5q0 2 2 2h12q2 0 2-2v-5',
  match: 'M3 7h17l-4-4M21 17H4l4 4',
  review: 'M5 3h10l4 4v14H5zM14 3v5h5M8.5 14l2.5 2.5 4.5-5',
  inbox: 'M3 13l4-9h10l4 9v6q0 1-1 1H4q-1 0-1-1zM3 13h5l2 3h4l2-3h5',
  back: 'M20 12H4m7-7-7 7 7 7',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  )
}
