import { useId, useMemo, useState, type FormEvent } from 'react'
import { Button, Dialog, DialogActions, FieldError, Input, Label, toast } from '@/components/common'
import { useT } from '@/i18n'
import { isValidEmail, MAX_NAME_LENGTH } from '@/services/excel'
import { useEventStore } from '@/store/eventStore'
import { useDepartments } from '@/store/selectors'
import type { CommandError, Participant } from '@/types'
import { nowIso } from '@/utils/dates'
import { normalizeEmployeeId, participantIdFor } from '@/utils/ids'

export interface ParticipantFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Participant to edit; omitted = add a new one. */
  participant?: Participant
}

export function ParticipantFormDialog({ open, onOpenChange, participant }: ParticipantFormDialogProps) {
  const t = useT('participants')
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={participant ? t('editTitle') : t('addTitle')}>
      <FormBody participant={participant} onDone={() => onOpenChange(false)} onCancel={() => onOpenChange(false)} />
    </Dialog>
  )
}

function FormBody({ participant, onDone, onCancel }: { participant?: Participant; onDone: () => void; onCancel: () => void }) {
  const t = useT('participants')
  const tc = useT('common')
  const departments = useDepartments()
  const ids = {
    employeeId: useId(),
    fullName: useId(),
    department: useId(),
    email: useId(),
    list: useId(),
  }
  const [employeeId, setEmployeeId] = useState(participant?.employeeId ?? '')
  const [fullName, setFullName] = useState(participant?.fullName ?? '')
  const [department, setDepartment] = useState(participant?.department ?? '')
  const [email, setEmail] = useState(participant?.email ?? '')
  const [submitted, setSubmitted] = useState(false)
  const [nameTouched, setNameTouched] = useState(false)
  const [storeError, setStoreError] = useState<string | null>(null)

  const nameError = useMemo(() => {
    const name = fullName.trim()
    if (name === '') return t('nameRequired')
    if (name.length > MAX_NAME_LENGTH) return t('nameTooLong', { max: MAX_NAME_LENGTH })
    return null
  }, [fullName, t])
  const showNameError = (submitted || nameTouched) && nameError !== null
  const emailWarning = email.trim() !== '' && !isValidEmail(email.trim())

  const describeError = (error: CommandError): string => {
    if (error.code === 'EMPLOYEE_ID_CONFLICT') {
      const other = useEventStore.getState().data.participants.find((p) => p.id === error.conflictingParticipantId)
      return t('employeeIdConflict', { employeeId: error.employeeId, name: other?.fullName ?? '' })
    }
    if (error.code === 'PARTICIPANT_NOT_FOUND') return t('participantNotFound')
    if (error.code === 'INVALID_NAME') return t('nameRequired')
    return t('saveFailed')
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    setStoreError(null)
    if (nameError !== null) return
    const store = useEventStore.getState()
    const name = fullName.trim()

    if (participant) {
      const r = store.updateParticipant(participant.id, { employeeId, fullName: name, department, email })
      if (!r.ok) {
        setStoreError(describeError(r.error))
        return
      }
      toast.success(t('updatedToast', { name }))
      onDone()
      return
    }

    const empId = employeeId.trim()
    if (empId !== '') {
      const key = normalizeEmployeeId(empId)
      const other = store.data.participants.find((p) => p.employeeId !== undefined && normalizeEmployeeId(p.employeeId) === key)
      if (other) {
        setStoreError(describeError({ code: 'EMPLOYEE_ID_CONFLICT', employeeId: empId, conflictingParticipantId: other.id }))
        return
      }
    }
    const input: Participant = {
      id: participantIdFor(empId === '' ? undefined : empId),
      fullName: name,
      extra: {},
      createdAt: nowIso(),
    }
    if (empId !== '') input.employeeId = empId
    if (department.trim() !== '') input.department = department.trim()
    if (email.trim() !== '') input.email = email.trim()
    const r = store.addParticipants([input], 'participant-add')
    if (r.added.length === 0) {
      setStoreError(t('saveFailed'))
      return
    }
    toast.success(t('addedToast', { name }))
    onDone()
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <Label htmlFor={ids.employeeId}>{t('fieldEmployeeId')}</Label>
        <Input
          id={ids.employeeId}
          value={employeeId}
          autoComplete="off"
          aria-describedby={`${ids.employeeId}-hint`}
          onChange={(e) => setEmployeeId(e.target.value)}
        />
        <p id={`${ids.employeeId}-hint`} className="mt-1.5 text-xs text-muted">
          {participant ? t('editIdNote', { id: participant.id }) : t('employeeIdHint')}
        </p>
      </div>
      <div>
        <Label htmlFor={ids.fullName}>
          {t('fieldFullName')} <span className="text-primary">*</span>
        </Label>
        <Input
          id={ids.fullName}
          value={fullName}
          autoComplete="off"
          aria-required
          aria-invalid={showNameError || undefined}
          aria-describedby={showNameError ? `${ids.fullName}-error` : undefined}
          onChange={(e) => setFullName(e.target.value)}
          onBlur={() => setNameTouched(true)}
        />
        <FieldError id={`${ids.fullName}-error`}>{showNameError ? nameError : null}</FieldError>
      </div>
      <div>
        <Label htmlFor={ids.department}>{t('fieldDepartment')}</Label>
        <Input
          id={ids.department}
          value={department}
          list={ids.list}
          autoComplete="off"
          placeholder={t('departmentPlaceholder')}
          onChange={(e) => setDepartment(e.target.value)}
        />
        <datalist id={ids.list}>
          {departments.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
      </div>
      <div>
        <Label htmlFor={ids.email}>{t('fieldEmail')}</Label>
        <Input
          id={ids.email}
          type="email"
          value={email}
          autoComplete="off"
          aria-describedby={emailWarning ? `${ids.email}-warning` : undefined}
          onChange={(e) => setEmail(e.target.value)}
        />
        {emailWarning ? (
          <p id={`${ids.email}-warning`} className="mt-1.5 text-xs text-fg">
            {t('emailWarning')}
          </p>
        ) : null}
      </div>
      {storeError ? (
        <p role="alert" className="rounded-control border border-danger/40 bg-danger/[0.06] px-3 py-2 text-sm text-danger">
          {storeError}
        </p>
      ) : null}
      <DialogActions>
        <Button variant="ghost" onClick={onCancel}>
          {tc('cancel')}
        </Button>
        <Button type="submit" variant="solid" className="max-sm:flex-auto!">
          {participant ? t('saveEdit') : t('saveAdd')}
        </Button>
      </DialogActions>
    </form>
  )
}
