import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { login } from '@/api/auth'
import { ApiError } from '@/api/client'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function Login() {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [wrongPassword, setWrongPassword] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    try {
      await login(password)
      navigate('/admin')
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error
      setWrongPassword(true)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">
            <Logo />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">{t('admin.login.password')}</Label>
              <Input
                id="password"
                type="password"
                autoFocus
                required
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setWrongPassword(false)
                }}
              />
              {wrongPassword && (
                <p role="alert" className="text-sm font-heading text-red-600">
                  {t('admin.login.wrong')}
                </p>
              )}
            </div>
            <Button type="submit">{t('admin.login.submit')}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
