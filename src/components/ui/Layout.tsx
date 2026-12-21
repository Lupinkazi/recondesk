import type { ComponentProps } from 'react'

export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return <div {...props} className={`rd-Card ${className}`} />
}

export function CardHeader({ className = '', ...props }: ComponentProps<'header'>) {
  return <header {...props} className={`rd-CardHeader ${className}`} />
}

export function CardContent({ className = '', ...props }: ComponentProps<'div'>) {
  return <div {...props} className={`rd-CardContent ${className}`} />
}

export function CardFooter({ className = '', ...props }: ComponentProps<'footer'>) {
  return <footer {...props} className={`rd-CardFooter ${className}`} />
}

export function Separator({ className = '', ...props }: ComponentProps<'hr'>) {
  return <hr {...props} className={`rd-Separator ${className}`} />
}

export function TableHeader({ className = '', ...props }: ComponentProps<'thead'>) {
  return <thead {...props} className={`rd-TableHeader ${className}`} />
}

export function TableBody({ className = '', ...props }: ComponentProps<'tbody'>) {
  return <tbody {...props} className={`rd-TableBody ${className}`} />
}

export function TableRow({ className = '', ...props }: ComponentProps<'tr'>) {
  return <tr {...props} className={`rd-TableRow ${className}`} />
}

export function TableHead({ className = '', ...props }: ComponentProps<'th'>) {
  return <th scope="col" {...props} className={`rd-TableHead ${className}`} />
}

export function TableCell({ className = '', ...props }: ComponentProps<'td'>) {
  return <td {...props} className={`rd-TableCell ${className}`} />
}

export function Table({ scrollLabel, ...props }: ComponentProps<'table'> & { scrollLabel?: string }) {
  return (
    <div className="rd-scroll" role={scrollLabel ? 'group' : undefined}
      aria-label={scrollLabel} tabIndex={scrollLabel ? 0 : undefined}>
      <table {...props} />
    </div>
  )
}
