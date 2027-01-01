"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import type { FeedbackModalProps } from "@/types/ui"
import type { OnboardingDepartment, OnboardingFunctionItem } from "@/types/onboarding"

export function useOnboarding() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [step, setStep] = useState(1)

  const [departments, setDepartments] = useState<OnboardingDepartment[]>([])
  const [subDepartments, setSubDepartments] = useState<OnboardingDepartment[]>([])
  const [pendingDepartment, setPendingDepartment] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const [functions, setFunctions] = useState<OnboardingFunctionItem[]>([])

  const [phone, setPhone] = useState("")
  const [birthDate, setBirthDate] = useState("")

  const [selectedDepartment, setSelectedDepartment] = useState<OnboardingDepartment | null>(null)
  const [selectedSubDepartment, setSelectedSubDepartment] = useState<OnboardingDepartment | null>(
    null
  )
  const [selectedFunctions, setSelectedFunctions] = useState<string[]>([])

  const [modalConfig, setModalConfig] = useState<Omit<FeedbackModalProps, "onClose">>({
    visible: false,
    type: "error",
    title: "",
    message: "",
  })

  const showModal = (type: "error", title: string, message: string) => {
    setModalConfig({ visible: true, type, title, message })
  }

  const handleCloseModal = () => {
    setModalConfig((prev) => ({ ...prev, visible: false }))
  }

  const handleDateChange = (text: string) => {
    let cleaned = text.replace(/\D/g, "")
    if (cleaned.length >= 8) cleaned = cleaned.substring(0, 8)
    let formatted = cleaned
    if (cleaned.length > 2) formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2)}`
    if (cleaned.length > 4)
      formatted = `${cleaned.slice(0, 2)}/${cleaned.slice(2, 4)}/${cleaned.slice(4)}`
    setBirthDate(formatted)
  }

  const handlePhoneChange = (text: string) => {
    let cleaned = text.replace(/\D/g, "")
    if (cleaned.length > 11) cleaned = cleaned.substring(0, 11)
    let formatted = cleaned
    if (cleaned.length > 2) formatted = `(${cleaned.slice(0, 2)}) ${cleaned.slice(2)}`
    if (cleaned.length > 7)
      formatted = `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`
    setPhone(formatted)
  }

  // Returns the pending request, or opens the app once a leader has approved it.
  const loadStatus = async (userId: string) => {
    // Approval swaps the request for a membership, so read the request first or both can look missing.
    const { data: request } = await supabase.from("department_join_requests").select("departments(name)")
      .eq("user_id", userId).maybeSingle().throwOnError()
    const { data: member } = await supabase.from("department_members").select("id")
      .eq("user_id", userId).limit(1).throwOnError()
    if (member.length) {
      router.replace("/")
      router.refresh()
      return "member"
    }
    setPendingDepartment(request?.departments?.name ?? null)
    return request ? "pending" : "none"
  }

  const checkApproval = async () => {
    setSaving(true)
    setNotice("")
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return router.replace("/login")
      const status = await loadStatus(user.id)
      if (status === "pending") setNotice("Seu pedido ainda está aguardando aprovação.")
      if (status === "none") {
        setStep(1)
        showModal("error", "Pedido não aprovado", "Fale com o líder ou escolha outro departamento.")
      }
    } catch {
      setNotice("Não foi possível verificar. Tente novamente.")
    } finally {
      setSaving(false)
    }
  }

  const cancelRequest = async () => {
    setSaving(true)
    setNotice("")
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase.from("department_join_requests").delete().eq("user_id", user?.id ?? "")
    if (error) setNotice("Não foi possível cancelar. Tente novamente.")
    else {
      setPendingDepartment(null)
      setStep(1)
    }
    setSaving(false)
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    router.replace("/login")
    router.refresh()
  }

  useEffect(() => {
    const loadRootDepartments = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) return
        const { data: depts } = await supabase
          .from("departments")
          .select("id, name, description, organization_id")
          .is("parent_id", null)
          .order("name")
        if (depts) setDepartments(depts)
        await loadStatus(user.id)
      } finally {
        setLoading(false)
      }
    }
    loadRootDepartments()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadSubDepartments = async (deptId: string) => {
    const { data: children } = await supabase
      .from("departments")
      .select("id, name, description, organization_id")
      .eq("parent_id", deptId)
      .order("name")
    return children || []
  }

  const loadFunctions = async (deptId: string) => {
    const { data: funcs } = await supabase
      .from("department_functions")
      .select("id, name, description")
      .eq("department_id", deptId)
      .order("name")
    if (funcs) setFunctions(funcs)
  }

  const handleSelectDepartment = async (dept: OnboardingDepartment) => {
    setSelectedDepartment(dept)
    setSubDepartments([])
    setSelectedFunctions([])

    setLoading(true)
    const children = await loadSubDepartments(dept.id)
    setLoading(false)

    if (children.length > 0) {
      setSubDepartments(children)
      setStep(3)
    } else {
      await loadFunctions(dept.id)
      setStep(4)
    }
  }

  const goNextStep = async () => {
    if (step === 1) {
      if (phone.length < 14 || birthDate.length < 10) {
        showModal("error", "Dados Incompletos", "Preencha o telefone e a data de nascimento corretamente.")
        return
      }
      setStep(2)
    } else if (step === 3) {
      if (!selectedSubDepartment) {
        showModal("error", "Selecione", "Escolha um sub-departamento.")
        return
      }
      await loadFunctions(selectedSubDepartment.id)
      setStep(4)
    }
  }

  const goBackStep = () => {
    if (step === 2) {
      setStep(1)
    }
    if (step === 3) {
      setStep(2)
      setSelectedSubDepartment(null)
      setSelectedDepartment(null)
      setSubDepartments([])
    }
    if (step === 4) {
      setSelectedFunctions([])
      if (subDepartments.length > 0) {
        setStep(3)
      } else {
        setStep(2)
        setSelectedDepartment(null)
        setSubDepartments([])
      }
    }
  }

  const toggleFunction = (funcId: string) => {
    setSelectedFunctions((prev) =>
      prev.includes(funcId) ? prev.filter((id) => id !== funcId) : [...prev, funcId]
    )
  }

  const handleFinish = async () => {
    if (selectedFunctions.length === 0) {
      showModal("error", "Atenção", "Selecione pelo menos uma função.")
      return
    }

    setSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Usuário não logado")

      const finalDeptId = selectedSubDepartment?.id || selectedDepartment?.id
      const organizationId = selectedSubDepartment?.organization_id || selectedDepartment?.organization_id

      if (!finalDeptId || !organizationId) throw new Error("Dados inválidos")

      const [day, month, year] = birthDate.split("/")
      const isoDate = `${year}-${month}-${day}`

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          organization_id: organizationId,
          phone,
          birth_date: isoDate,
        })
        .eq("user_id", user.id)

      if (profileError) throw profileError

      const { error: requestError } = await supabase.from("department_join_requests").insert({
        user_id: user.id,
        department_id: finalDeptId,
        function_ids: selectedFunctions,
      })

      if (requestError) throw requestError

      // The request is saved and shows up in the app even if this notification fails.
      void fetch("/api/push/join-request", { method: "POST", keepalive: true }).catch(() => {})

      setNotice("")
      setPendingDepartment((selectedSubDepartment ?? selectedDepartment)!.name)
    } catch (error) {
      showModal("error", "Erro", error instanceof Error ? error.message : "Falha ao salvar dados.")
    } finally {
      setSaving(false)
    }
  }

  return {
    loading,
    saving,
    pendingDepartment,
    notice,
    checkApproval,
    cancelRequest,
    signOut,
    step,
    departments,
    subDepartments,
    functions,
    phone,
    birthDate,
    selectedDepartment,
    selectedSubDepartment,
    selectedFunctions,
    modalConfig,
    handleDateChange,
    handlePhoneChange,
    handleSelectDepartment,
    setSelectedSubDepartment,
    goNextStep,
    goBackStep,
    toggleFunction,
    handleFinish,
    handleCloseModal,
  }
}
