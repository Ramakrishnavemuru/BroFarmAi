import { Slot } from '@radix-ui/react-slot'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost'; asChild?: boolean }
export function Button({ className, variant = 'primary', asChild = false, ...props }: Props) {
  const Component = asChild ? Slot : 'button'
  return <Component className={cn('button', `button-${variant}`, className)} {...props} />
}
