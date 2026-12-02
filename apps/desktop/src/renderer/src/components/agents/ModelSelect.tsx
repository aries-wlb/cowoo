import type { EngineModelCatalog } from '@cowoo/shared'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { cn } from '@/lib/class-names'

const DEFAULT_MODEL_VALUE = '__default__'

interface ModelSelectProps {
  readonly value: string | null
  readonly catalog?: EngineModelCatalog
  readonly triggerClassName?: string
  readonly contentClassName?: string
  readonly align?: 'start' | 'center' | 'end'
  readonly disabled?: boolean
  onChange(model: string | null): void
}

export const ModelSelect = memo(function ModelSelect({
  value,
  catalog,
  triggerClassName,
  contentClassName,
  align = 'start',
  disabled = false,
  onChange
}: ModelSelectProps) {
  const { t } = useTranslation()
  const models = catalog?.models ?? []

  return (
    <Select
      value={value ?? DEFAULT_MODEL_VALUE}
      disabled={disabled}
      onValueChange={(next) => onChange(next === DEFAULT_MODEL_VALUE ? null : next)}
    >
      <SelectTrigger className={cn('h-9 w-full', triggerClassName)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        align={align}
        sideOffset={8}
        className={cn('max-h-80 min-w-[300px]', contentClassName)}
      >
        <SelectItem value={DEFAULT_MODEL_VALUE}>
          {catalog?.defaultModel
            ? t('agent.defaultModelNamed', {
                model: catalog.defaultModel,
                defaultValue: 'Default ({{model}})'
              })
            : t('agent.defaultModel', 'Engine Default')}
        </SelectItem>
        {models.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
})
