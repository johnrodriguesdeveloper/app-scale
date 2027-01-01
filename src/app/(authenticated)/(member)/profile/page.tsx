"use client"

import { useRef } from "react"
import { Bell, Calendar, Camera, Loader2, LogOut, Moon, Phone, User } from "lucide-react"
import { FeedbackModal } from "@/components/FeedbackModal"
import { IconInput } from "@/components/form/icon-input"
import { Loading } from "@/components/loading"
import { MemberAvatar } from "@/components/MemberAvatar"
import { InstallAppButton } from "@/components/nav/install-app-button"
import { List, Page, rowClass, RowContent, SectionTitle } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useProfile } from "@/features/profile/useProfile"
import { usePushSubscription } from "@/features/pwa/usePushSubscription"
import { useSettings } from "@/features/settings/useSettings"
import { PlateFields } from "@/features/vehicles/PlateFields"

const labelClass = "mb-2 block text-sm font-medium text-muted-foreground"

export default function ProfilePage() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const {
    profile,
    loading,
    saving,
    uploadingAvatar,
    editingName,
    setEditingName,
    editingPhone,
    editingBirthDate,
    editingPlates,
    setEditingPlates,
    modalConfig,
    handleDateChange,
    handlePhoneChange,
    handleSaveProfile,
    handleAvatarChange,
    closeModal,
  } = useProfile()
  const { isDark, handleToggleTheme, handleSignOut, openPortfolio } = useSettings()
  const push = usePushSubscription()

  if (loading) return <Page title="Perfil"><Loading /></Page>

  return (
    <Page title="Perfil">
      <div className="mb-6 flex flex-col items-center gap-3">
        <div className="relative">
          <MemberAvatar avatarUrl={profile?.avatar_url} name={profile?.full_name} className="size-24" fallbackClassName="text-3xl" />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            className="absolute -right-1 -bottom-1 flex size-10 items-center justify-center rounded-full border-4 border-background bg-primary text-primary-foreground disabled:opacity-50"
            aria-label="Trocar foto de perfil"
          >
            {uploadingAvatar ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleAvatarChange(file)
              e.target.value = ""
            }}
          />
        </div>
        <p className="text-center text-xl font-bold">{profile?.full_name}</p>
      </div>

      <SectionTitle>Meus dados</SectionTitle>
      <form
        className="flex flex-col gap-4 rounded-3xl bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault()
          handleSaveProfile()
        }}
      >
        <div>
          <label htmlFor="profile-name" className={labelClass}>Nome completo</label>
          <IconInput id="profile-name" icon={User} value={editingName} onChange={(e) => setEditingName(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="profile-birth" className={labelClass}>Data de nascimento</label>
          <IconInput
            id="profile-birth"
            icon={Calendar}
            placeholder="DD/MM/AAAA"
            value={editingBirthDate}
            onChange={(e) => handleDateChange(e.target.value)}
            maxLength={10}
            inputMode="numeric"
          />
        </div>
        <div>
          <label htmlFor="profile-phone" className={labelClass}>WhatsApp</label>
          <IconInput
            id="profile-phone"
            icon={Phone}
            placeholder="(DD) 99999-9999"
            value={editingPhone}
            onChange={(e) => handlePhoneChange(e.target.value)}
            maxLength={15}
            inputMode="tel"
          />
        </div>
        <div>
          <label htmlFor="profile-plate" className={labelClass}>Placa do carro</label>
          <PlateFields id="profile-plate" plates={editingPlates} onChange={setEditingPlates} />
          <p className="mt-2 text-sm text-muted-foreground">
            Deixe em branco se não tiver carro. Só a coordenação e os líderes do Diaconato e a administração podem
            consultar. Eles veem seu nome, a placa e o WhatsApp.
          </p>
        </div>
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? <Loader2 className="size-5 animate-spin" /> : "Salvar"}
        </Button>
      </form>

      <SectionTitle>Preferências</SectionTitle>
      <List>
        {push.isSupported && (
          <div className={rowClass}>
            <RowContent icon={Bell} title="Notificações" detail="Escalas, prazos e pedidos" />
            <Switch
              aria-label="Notificações"
              checked={push.isSubscribed}
              disabled={push.loading}
              onCheckedChange={(checked) => (checked ? push.subscribe() : push.unsubscribe())}
            />
          </div>
        )}
        <div className={rowClass}>
          <RowContent icon={Moon} title="Modo escuro" />
          <Switch aria-label="Modo escuro" checked={isDark} onCheckedChange={handleToggleTheme} />
        </div>
      </List>

      <div className="mt-6 flex flex-col gap-3">
        <InstallAppButton className="h-12 w-full" />
        <Button size="lg" variant="destructive" onClick={handleSignOut}><LogOut /> Sair</Button>
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Versão 1.0.0, feito por{" "}
        <button className="font-semibold text-link" onClick={openPortfolio}>John Rodrigues</button>
      </p>

      <FeedbackModal
        visible={modalConfig.visible}
        type={modalConfig.type}
        title={modalConfig.title}
        message={modalConfig.message}
        onClose={closeModal}
      />
    </Page>
  )
}
