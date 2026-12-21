import type { ComponentProps, ReactNode } from 'react'
import type { Status } from '../../types/ui'

export interface BadgeProps extends ComponentProps<'span'> {
  variant?: Status | 'neutral'
}

export function Badge({ variant = 'neutral', className = '', ...props }: BadgeProps) {
  return <span {...props} className={`rd-badge tone-${variant} ${className}`} />
}

export interface AlertProps extends ComponentProps<'div'> {
  variant?: Exclude<Status, 'danger'> | 'error'
}

export function Alert({ variant = 'information', children, className = '', ...props }: AlertProps) {
  return (
    <div role={variant === 'error' ? 'alert' : 'status'} {...props}
      className={`rd-alert tone-${variant === 'error' ? 'danger' : variant} ${className}`}>
      <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {variant === 'warning' ? <path d="M12 3 2 21h20Z"/> : <circle cx="12" cy="12" r="9"/>}
        <path d={{ success: 'm8 12 3 3 5-6', information: 'M12 8h.01M12 12v4', error: 'M9 9l6 6m0-6-6 6', warning: 'M12 10v4m0 3h.01' }[variant]}/>
      </svg>
      <div>{children}</div>
    </div>
  )
}

export interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="rd-empty">
      <span aria-hidden>{icon}</span>
      <h3 className="card-heading">{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}
