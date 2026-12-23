"""Start the Windows setup with a double click. No elevation is required."""
import sys
import tkinter as tk
from tkinter import messagebox

if __name__ == "__main__":
    root = tk.Tk()
    root.withdraw()
    if sys.version_info < (3, 10) or sys.platform != "win32":
        messagebox.showerror("sysDATIQ", "Die Einrichtung benötigt Windows und Python ab Version 3.10.")
    else:
        try:
            from scripts.windows_setup import wizard
            wizard(root)
        except Exception as error:
            messagebox.showerror("sysDATIQ", "Einrichtung nicht möglich. Das Paket vollständig entpacken.\n"+str(error))
