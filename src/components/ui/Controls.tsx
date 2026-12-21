import { useId, type ComponentProps, type ReactNode } from 'react'
import type { ButtonVariant, SelectOption } from '../../types/ui'

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
}

export function Button({ variant = 'primary', size = 'md', loading, disabled, children, className = '', type = 'button', ...props }: ButtonProps) {
  return (
    <button {...props} type={type} disabled={disabled || loading} aria-busy={loading}
      className={`rd-button rd-${variant} ${size} ${className}`}>
      {loading && <span aria-hidden className="spinner" />}
      {children}
    </button>
  )
}

interface FieldProps {
  id?: string
  label: string
  helperText?: string
  error?: string
  'aria-describedby'?: string
}

function Field({ id, label, helperText, error, children }: FieldProps & { children: ReactNode }) {
  return (
    <div className="rd-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {(error || helperText) && <span id={id + '-note'} className={error ? 'invalid' : ''}>{error || helperText}</span>}
    </div>
  )
}

function useField({ id, helperText, error, 'aria-describedby': description }: FieldProps) {
  const generated = useId()
  id ??= generated
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [description, (error || helperText) && id + '-note'].filter(Boolean).join(' ') || undefined,
  }
}

export interface InputProps extends FieldProps, ComponentProps<'input'> {}

export function Input({ label, helperText, error, ...props }: InputProps) {
  const field = useField({ ...props, label, helperText, error })
  return (
    <Field id={field.id} label={label} helperText={helperText} error={error}>
      <input {...props} {...field} />
    </Field>
  )
}

export interface SelectProps extends FieldProps, Omit<ComponentProps<'select'>, 'children'> {
  options: readonly SelectOption[]
}

export function Select({ label, helperText, error, options, ...props }: SelectProps) {
  const field = useField({ ...props, label, helperText, error })
  return (
    <Field id={field.id} label={label} helperText={helperText} error={error}>
      <select {...props} {...field}>
        {options.map(option => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
    </Field>
  )
}

export interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  label: string
}

export function Checkbox({ label, ...props }: CheckboxProps) {
  return <label className="rd-check"><input {...props} type="checkbox" />{label}</label>
}

