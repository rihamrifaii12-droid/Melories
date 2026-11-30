# Melories

Melories transforme les souvenirs en mélodies. Ce projet de M1 MIAGE associe une interface Angular 22 standalone à une API Express et à MongoDB via Mongoose.

- Écouter les six instruments et essayer leurs mini-claviers.
- Composer au studio sur une grille de 32 pas, choisir le tempo, l’humeur et la couleur de pochette, puis régler le volume et la réverbération.
- Retrouver ses mélodies dans une collection de vinyles paginée, les écouter, les renommer ou les supprimer.
- Exporter un fichier WAV, le télécharger ou l’ajouter à un souvenir. Chaque composition conserve ses scènes et leurs brouillons audio privés.
- Créer un compte et retrouver ses compositions dans un espace protégé par JWT.

## Guide pour les correcteurs

### Prérequis

- Node.js 24 avec npm. Vérifiez avec `node -v` et `npm -v`. [Compatibilité Angular](https://angular.dev/reference/versions)

### Option recommandée — MongoDB Atlas

Une URI Atlas personnelle vous est fournie dans le message du rendu Moodle. Cette option ne nécessite aucune installation de base de données.

Copiez `backend/.env.example` dans `backend/.env`. Collez l’URI Atlas complète comme valeur de `MONGODB_URI`, choisissez une valeur longue et aléatoire pour `JWT_SECRET` et gardez `PORT=3000`. Conservez ce fichier sur votre poste.

### Option alternative — MongoDB local

MongoDB Community installé et démarré localement sur `127.0.0.1:27017`. Sous Windows, utilisez l’installeur MSI officiel en laissant l’option d’installation comme service activée, ou exécutez `winget install MongoDB.Server`. Après installation, vérifiez que le service MongoDB est démarré. [Installation de MongoDB Community](https://www.mongodb.com/docs/manual/administration/install-community/) · [Service MongoDB sous Windows](https://www.mongodb.com/docs/manual/administration/run-mongodb-windows/)

Copiez `backend/.env.example` dans `backend/.env`, conservez `MONGODB_URI=mongodb://127.0.0.1:27017/melories` et `PORT=3000`, puis choisissez une valeur longue et aléatoire pour `JWT_SECRET`.

### Installation et lancement

Les commandes sont les mêmes pour Atlas et MongoDB local. Dans un premier terminal, depuis la racine du dépôt :
```bash
cd backend
npm install
npm run seed
npm run dev
```

Dans un second terminal, depuis la racine du dépôt :

```bash
cd frontend
npm install
npm start
```

Ouvrez [Melories](http://localhost:4200). Le proxy Angular transmet les requêtes `/api` au backend sur le port 3000.

**Compte de démonstration** — `demo@melories.fr` / `Melories2026`. La commande `npm run seed` crée le compte et ses quatre mélodies si nécessaire. Une nouvelle exécution conserve les exemples existants, leurs modifications et le mot de passe déjà défini pour le compte.

### Visite guidée en six étapes

1. **Accueil** — Ouvrez la page d’accueil et connectez-vous avec le compte de démonstration pour retrouver les dernières mélodies.
2. **Instruments** — Essayez les mini-claviers, puis cliquez sur **Composer avec cet instrument** pour ouvrir le studio avec ce timbre.
3. **Studio** — Donnez un titre à la mélodie. Posez quelques notes sur la grille et utilisez **Lecture** pour les écouter.
4. **Enregistrer et terminer** — Enregistrez la mélodie et revenez à la bibliothèque.
5. **Mes créations** — Retrouvez la nouvelle pochette et les quatre exemples. Écoutez-les, puis ouvrez une mélodie dans le studio.
6. **Export WAV et souvenirs** — Dans le studio, choisissez **Exporter en audio**, puis **Télécharger** ou **Ajouter à mes souvenirs**. Pour retrouver le lecteur du brouillon associé, ouvrez **Souvenirs** depuis la pochette.

## Stockage

MongoDB contient les comptes, les compositions, les notes, les scènes et les métadonnées des brouillons audio. Le contenu audio est stocké dans `backend/data/uploads/` et servi par une route authentifiée qui contrôle le propriétaire. Les échantillons des instruments sont des ressources publiques livrées avec le frontend.

## Tests

Depuis la racine du dépôt :

```bash
cd backend
npm test
npm run check
cd ../frontend
npm test -- --watch=false
npm run build
```

## Dépannage

| Symptôme | Vérification |
| --- | --- |
| Atlas — `Unable to connect to MongoDB` | Vérifiez votre connexion Internet, que l’URI a été copiée en entier et qu’aucun VPN ou antivirus n’intercepte les connexions TLS. Si le problème persiste, utilisez MongoDB local. |
| MongoDB local — `Unable to connect to MongoDB` | Démarrez MongoDB Community et vérifiez que l’URI locale pointe vers `127.0.0.1:27017`. Utilisez `127.0.0.1` plutôt que `localhost` si celui-ci est résolu en IPv6 alors que MongoDB écoute en IPv4. |
| Port occupé | Libérez le port concerné ou changez-le. Si vous changez le port du backend, modifiez aussi la cible dans `frontend/proxy.conf.json`. Pour Angular, vous pouvez lancer `npm start -- --port 4201` et ouvrir l’adresse indiquée. |
| API inaccessible | Vérifiez que le serveur backend est démarré et ouvrez [la route de santé](http://localhost:3000/api/health). |
| Exemples absents | Exécutez `npm run seed` avec la même URI que celle du serveur, puis connectez-vous avec le compte de démonstration. |


## Crédits

- **Piano, guitare, violon, trompette et nay** — échantillons de la banque FluidR3_GM de Frank Wen et contributeurs, convertis en MP3 par Benjamin Gleitzman. Le nay utilise le timbre de shakuhachi. Melories extrait huit notes par timbre sans réencodage, puis transpose et ajuste le niveau à la lecture. [Banque MIDI.js](https://github.com/gleitz/midi-js-soundfonts#soundfonts-available) · [CC BY 3.0 pour la distribution MIDI.js](https://creativecommons.org/licenses/by/3.0/) · [Licence MIT de la banque d’origine](frontend/public/samples/FLUIDR3-LICENSE.txt).
- **Oud** — aperçus MP3 haute qualité de trois enregistrements de hammondman, joués avec transposition. [Sol2](https://freesound.org/people/hammondman/sounds/172682/) · [La2](https://freesound.org/people/hammondman/sounds/172683/) · [Do3](https://freesound.org/people/hammondman/sounds/172684/) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

## 🎬 Vidéo de démonstration

[![Démo de Melories](https://img.youtube.com/vi/j7d57EFUyqc/maxresdefault.jpg)](https://youtu.be/j7d57EFUyqc)