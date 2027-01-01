"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { fetchContacts } from "@/lib/contacts"
import { createClient, getSessionUser } from "@/lib/supabase/client"
import type { FeedbackModalProps } from "@/types/ui"
import type { UserProfile } from "@/types/profile"
import { resizeImage } from "@/lib/image"
import { cleanPlate, savePlate } from "@/features/vehicles/plate"

const AVATAR_MAX_BYTES = 8 * 1024 * 1024
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"]

const queryKey = ["profile"]

async function fetchProfile(supabase: ReturnType<typeof createClient>): Promise<UserProfile | null> {
  const user = await getSessionUser(supabase)
  if (!user) return null

  const [{ data }, contacts, { data: vehicle }] = await Promise.all([
    supabase.from("profiles").select("full_name, avatar_url").eq("user_id", user.id).single().throwOnError(),
    fetchContacts([user.id]),
    supabase.from("member_vehicles").select("plate").eq("user_id", user.id).maybeSingle().throwOnError(),
  ])
  const own = contacts.get(user.id)
  return { ...data, phone: own?.phone ?? null, birth_date: own?.birth_date ?? null, plate: vehicle?.plate ?? null }
}

export function useProfile() {
  const router = useRouter()
  const supabase = createClient()
  const queryClient = useQueryClient()

  const { data: profile, isLoading: loading } = useQuery({
    queryKey,
    queryFn: () => fetchProfile(supabase),
  })

  const [editingName, setEditingName] = useState("")
  const [editingPhone, setEditingPhone] = useState("")
  const [editingBirthDate, setEditingBirthDate] = useState("")
  const [editingPlate, setEditingPlate] = useState("")
  const initialized = useRef(false)

  useEffect(() => {
    if (!profile || initialized.current) return
    initialized.current = true

    setEditingName(profile.full_name || "")
    setEditingPhone(profile.phone || "")
    setEditingPlate(profile.plate || "")

    if (profile.birth_date) {
      const [year, month, day] = profile.birth_date.split("-")
      setEditingBirthDate(`${day}/${month}/${year}`)
    }
  }, [profile])

  const [modalConfig, setModalConfig] = useState<Omit<FeedbackModalProps, "onClose">>({
    visible: false,
    type: "success",
    title: "",
    message: "",
  })

  const handleDateChange = (text: string) => {
    let cleaned = text.replace(/\D/g, "")
    if (cleaned.length >= 8) cleaned = cleaned.substring(0, 8)
    let formatted = cleaned
    if (cleaned.length > 2) formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`
    if (cleaned.length > 4)
      formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4)}`
    setEditingBirthDate(formatted)
  }

  const handlePhoneChange = (text: string) => {
    let cleaned = text.replace(/\D/g, "")
    if (cleaned.length > 11) cleaned = cleaned.substring(0, 11)
    let formatted = cleaned
    if (cleaned.length > 2) formatted = `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`
    if (cleaned.length > 7)
      formatted = `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`
    setEditingPhone(formatted)
  }

  const showModal = (type: "success" | "error", title: string, message: string) => {
    setModalConfig({ visible: true, type, title, message })
  }

  const closeModal = () => {
    setModalConfig((prev) => ({ ...prev, visible: false }))
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!editingName.trim()) {
        throw new Error("O nome não pode ficar em branco.")
      }

      const user = await getSessionUser(supabase)
      if (!user) return

      let isoDate: string | null = null
      if (editingBirthDate.length === 10) {
        const [day, month, year] = editingBirthDate.split("/")
        isoDate = `${year}-${month}-${day}`
      }

      // Only a change counts as an answer, so the home page still asks those who left it blank.
      if (editingPlate !== (profile?.plate ?? "")) await savePlate(editingPlate)

      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: editingName.trim(),
          phone: editingPhone.trim(),
          birth_date: isoDate,
        })
        .eq("user_id", user.id)

      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      showModal("success", "Sucesso!", "Seus dados foram atualizados com sucesso.")
    },
    onError: (error) => {
      showModal(
        "error",
        "Erro",
        error instanceof Error ? error.message : "Falha ao salvar as alterações."
      )
    },
  })

  const uploadAvatarMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
        throw new Error("Envie uma imagem JPEG, PNG ou WebP.")
      }
      if (file.size > AVATAR_MAX_BYTES) {
        throw new Error("A imagem deve ter no máximo 8MB.")
      }

      const user = await getSessionUser(supabase)
      if (!user) return

      const resized = await resizeImage(file)

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(`${user.id}/avatar.jpg`, resized, {
          contentType: "image/jpeg",
          upsert: true,
        })
      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(`${user.id}/avatar.jpg`)

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: `${publicUrl}?v=${Date.now()}` })
        .eq("user_id", user.id)

      if (updateError) throw updateError
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
    },
    onError: (error) => {
      showModal(
        "error",
        "Erro",
        error instanceof Error ? error.message : "Falha ao atualizar a foto de perfil."
      )
    },
  })

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.replace("/login")
    router.refresh()
  }

  return {
    profile,
    loading,
    saving: saveMutation.isPending,
    uploadingAvatar: uploadAvatarMutation.isPending,
    editingName,
    setEditingName,
    editingPhone,
    editingBirthDate,
    editingPlate,
    handlePlateChange: (text: string) => setEditingPlate(cleanPlate(text)),
    modalConfig,
    handleDateChange,
    handlePhoneChange,
    handleSaveProfile: () => saveMutation.mutateAsync(),
    handleAvatarChange: (file: File) => uploadAvatarMutation.mutateAsync(file),
    handleLogout,
    closeModal,
  }
}
