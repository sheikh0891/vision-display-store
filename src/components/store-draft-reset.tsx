import { RotateCcw } from 'lucide-react'
import { Button, buttonVariants } from './ui/button'
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from './ui/alert-dialog'

export function StoreDraftReset({ disabled, onConfirm }: { disabled: boolean; onConfirm: () => void }) {
  return <AlertDialog>
    <AlertDialogTrigger asChild><Button type="button" variant="outline" disabled={disabled} className="mt-3 min-h-11 w-full"><RotateCcw/>Effacer mon brouillon et recommencer</Button></AlertDialogTrigger>
    <AlertDialogContent className="max-w-[calc(100%-2rem)] rounded-md sm:max-w-lg">
      <AlertDialogHeader>
        <AlertDialogTitle>Recommencer la création de ma boutique ?</AlertDialogTitle>
        <AlertDialogDescription>Le nom, l’adresse, la catégorie et la description sauvegardés sur cet appareil seront effacés. Cette action est définitive. Vos boutiques et demandes déjà envoyées ne seront pas modifiées.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter className="gap-2 sm:space-x-0">
        <AlertDialogCancel asChild><Button type="button" variant="outline">Garder mon brouillon</Button></AlertDialogCancel>
        <AlertDialogAction asChild className={buttonVariants({ variant: 'destructive' })} onClick={onConfirm}><Button type="button" variant="destructive">Effacer et recommencer</Button></AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}