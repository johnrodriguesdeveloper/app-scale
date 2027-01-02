"use client"

import { lazy, Suspense, useEffect, useState } from "react"
import { preloadWhenIdle } from "@/lib/preload"

// Keeps dialog code out of the page bundle. The code arrives when the browser is idle or on first open.
function onDemand<P extends { visible: boolean }>(load: () => Promise<React.ComponentType<P>>) {
  const Modal = lazy(async () => ({ default: await load() })) as unknown as React.ComponentType<P>

  return function OnDemandModal(props: P) {
    const [state, setState] = useState({ visible: false, opens: 0 })
    if (props.visible !== state.visible) {
      setState({ visible: props.visible, opens: state.opens + Number(props.visible) })
    }
    useEffect(() => preloadWhenIdle(async () => { await load() }), [])

    // A new key per opening resets the form, and staying mounted on close keeps the exit animation.
    return state.opens ? <Suspense><Modal key={state.opens} {...props} /></Suspense> : null
  }
}

export const ConfirmModal = onDemand(() => import("./ConfirmModal").then((m) => m.ConfirmModal))
export const PromptModal = onDemand(() => import("./PromptModal").then((m) => m.PromptModal))
export const AddMemberModal = onDemand(() => import("@/features/departments/AddMemberModal").then((m) => m.AddMemberModal))
export const EditFunctionModal = onDemand(() => import("@/features/departments/EditFunctionModal").then((m) => m.EditFunctionModal))
export const RosterPdfModal = onDemand(() => import("@/features/roster/RosterPdfModal").then((m) => m.RosterPdfModal))
export const ScheduleFormModal = onDemand(() => import("@/features/settings/ScheduleFormModal").then((m) => m.ScheduleFormModal))
