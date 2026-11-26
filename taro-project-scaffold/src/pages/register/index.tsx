import { Button, Input, Label, Navigator, Text, View } from '@tarojs/components'
import { Provider, useAtomValue, useSetAtom } from 'jotai'
import { useState } from 'react'
import { registrationAtom, submitRegistrationAtom } from './register-atoms'
import './index.less'

function RegistrationForm() {
  const registration = useAtomValue(registrationAtom)
  const submitRegistration = useSetAtom(submitRegistrationAtom)
  const [emailInput, setEmailInput] = useState('')
  const [phoneInput, setPhoneInput] = useState('')
  const [password, setPassword] = useState('')
  const [validationError, setValidationError] = useState('')
  const submitting = registration.status === 'submitting'
  const errorMessage = validationError || (registration.status === 'error' ? registration.message : '')

  const handleSubmit = () => {
    if (submitting) return
    const email = emailInput.trim()
    const phone = phoneInput.trim()

    if (!email && !phone) {
      setValidationError('请至少填写邮箱或手机号')
      return
    }
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
      setValidationError('请输入有效的邮箱地址')
      return
    }
    if (phone && !/^\+?[1-9]\d{6,14}$/.test(phone)) {
      setValidationError('请输入 7～15 位手机号，可在开头填写 +')
      return
    }
    const passwordLength = [...password].length
    if (passwordLength < 8 || passwordLength > 128) {
      setValidationError('密码长度须为 8～128 个字符')
      return
    }

    setValidationError('')
    void submitRegistration(email ? { email, phone: phone || undefined, password } : { phone, password })
  }

  if (registration.status === 'success') {
    return (
      <View className='register-page__panel'>
        <Text className='register-page__title'>注册成功</Text>
        <Navigator className='register-page__home' url='/pages/index/index' openType='reLaunch'>
          返回首页
        </Navigator>
      </View>
    )
  }

  return (
    <View className='register-page__panel'>
      <Text className='register-page__title'>注册账号</Text>
      <Text className='register-page__hint'>邮箱和手机号至少填写一项</Text>
      <View className='register-page__form'>
        <View className='register-page__field'>
          <Label for='register-email'>邮箱</Label>
          <Input
            id='register-email'
            className='register-page__input'
            placeholder='请输入邮箱'
            maxlength={-1}
            value={emailInput}
            onInput={({ detail }) => setEmailInput(detail.value)}
          />
        </View>
        <View className='register-page__field'>
          <Label for='register-phone'>手机号</Label>
          <Input
            id='register-phone'
            className='register-page__input'
            placeholder='请输入手机号，可带 +'
            value={phoneInput}
            onInput={({ detail }) => setPhoneInput(detail.value)}
          />
        </View>
        <View className='register-page__field'>
          <Label for='register-password'>密码</Label>
          <Input
            id='register-password'
            className='register-page__input'
            password
            placeholder='8～128 个字符'
            maxlength={-1}
            value={password}
            onInput={({ detail }) => setPassword(detail.value)}
            onConfirm={handleSubmit}
          />
        </View>
        {errorMessage && <Text className='register-page__error'>{errorMessage}</Text>}
        <Button className='register-page__submit' type='primary' loading={submitting} disabled={submitting} onClick={handleSubmit}>
          {submitting ? '注册中…' : '注册'}
        </Button>
      </View>
    </View>
  )
}

export default function RegisterPage() {
  return (
    <View className='register-page'>
      <Provider>
        <RegistrationForm />
      </Provider>
    </View>
  )
}
