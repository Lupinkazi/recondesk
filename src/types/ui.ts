export type Status = 'success' | 'warning' | 'danger' | 'information'
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}
