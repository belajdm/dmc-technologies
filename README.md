# dmc-technologies

Site vitrine de DMC Technologies (France · Centrafrique · Côte d'Ivoire), publié avec GitHub Pages.

- `index.html` : page d'accueil (solutions, références, implantations, devis)
- `social-networks/` : écosystème digital interactif (communautés WhatsApp et réseaux sociaux)
- `aide/` : centre d'aide (charte des communautés, FAQ, sécurité, signalement)
- `ressources/` : livre blanc et kits logos à télécharger
- `applications/` : les applications DMC (arbre généalogique : arbre.dmc-technologies.fr), avec un aperçu intégré
- `administration/` : menu privé façon écran d'accueil d'iPhone, qui mène aux tableaux de métriques ; lien « Administration » en pied de page. Pour ajouter un tableau, compléter la liste `TABLEAUX` en haut du script de la page
- `metriques/` : page privée de métriques (WhatsApp, Instagram, Facebook, Threads), protégée par une clé d'accès et alimentée par le serveur Cloudflare `dmc-metrics` ; elle sert aussi à programmer les publications Threads et les posts Facebook (avec illustration créée par IA) ; non indexée et absente du menu
- `historique/` : page privée d'historique (courbes par canal sur 28 jours, 90 jours ou 1 an, résumé de la semaine), même clé d'accès ; lit le point d'accès `/historique` du serveur `dmc-metrics`, alimenté chaque matin par un relevé dans la base D1 `dmc-bi`
- `prives/` : page privée des numéros privés du robot WhatsApp DMC (ni réponse automatique ni enregistrement), même clé d'accès ; lit et modifie la table `numeros_prives` de la base D1 `contacts-whatsapp` par le point d'accès `/prives` du serveur `dmc-metrics`
- `telechargements/` : fichiers proposés en téléchargement (déposer ici le PDF du livre blanc)
- `assets/` : logo DMC, favicon et logos des partenaires

Site statique en HTML, CSS et JavaScript, sans dépendance ni étape de build.

## Mise en ligne

Settings › Pages › Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
