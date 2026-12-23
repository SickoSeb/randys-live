/* Einstellungen für diese Filiale.
   sheetId = Google-Tabelle "Randy's Menüboard – Daten". Für eine neue Franchise-Filiale
   die Tabelle kopieren und hier die neue ID eintragen. */
window.RANDY_CONFIG = {
  filiale: 'Lindwedel',
  sheetId: '1keorJNt0ZZ6_rRwO7wQ57LIA_n0I6gbL95KWT7dLbm8',
  refreshMinuten: 10,      // so oft holt das Board neue Preise aus der Tabelle
  wandAlleSekunden: 210,   // alle 3:30 Minuten läuft ein Video über alle 3 Bildschirme
  wandDauer: 15,           // so lange dauert der Wand-Moment
  leicht: true             // keine bewegten Unschärfen. Bildrate regelt das Board selbst (volle Bildrate, sonst gleichmäßige 30)
};
