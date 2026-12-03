# Walkthrough run, 2026-12-03 (French)

The complete ChatGPT conversation behind https://docs.ghostype.ca/exemple and /example (ticket aifuse99/ghostype-chrome#95, spec #89).

- **Where:** chatgpt.com, signed out (ChatGPT's free, no-account mode), in Chromium with Ghostype 0.3.3 loaded from aifuse99/ghostype-chrome `main`, its six Default quickprompts as installed.
- **The deck:** signed-out ChatGPT accepts no files, so the deck's text (the French PDF of release `slides-2026-12-03`, 1,865 words) was copied, and `/s1-explore` pasted it through its `{clipboard}` Placeholder.
- **How each message was typed:** the "You decide" answer first, then the Trigger, typed in full so Ghostype expanded it with no Tab. Each user message below is exactly what was sent, apart from the deck text in message 1.
- **Who decided:** an agent, at the owner's request (2026-12-03), made the six decisions; they are the "You decide" callouts on the page.
- **Not shown:** the ads signed-out ChatGPT displays under some answers.
- **Tables:** ChatGPT's tables are flattened to `cell | cell` rows by the text capture.

## Step 1: `/s1-explore`

### Sent

```text
Réponds en français. Je veux une fiche synthèse d’une page de cette présentation.
Deeply analyze the following to understand what it DOES, how it WORKS, and why it EXISTS.

[The deck's text, 1,865 words, pasted by {clipboard}]

---
Please:
- Identify the purpose and key features
- Trace the primary flow and logic
- Map the structure and key components
- Note dependencies, integrations, and external factors
- Identify patterns and key decisions
- Summarize: purpose, features, architecture, flows, key components
- Confirm your understanding with me
```

### ChatGPT

Fiche synthèse — Résoudre des problèmes avec un agent IA

CONFÉRENCE · EVANS CASTONGUAY · CERENCE

Comprendre l’IA, puis bien la diriger

1. Objectif et raison d’être

Cette conférence explique comment passer d'une utilisation de l’IA comme simple outil de questions-réponses à son utilisation comme partenaire de travail capable de réaliser des tâches complexes avec un certain degré d’autonomie.

Son message central : la qualité des résultats dépend autant de la façon dont on dirige l’IA que de ses capacités techniques.

Le problème auquel elle répond est le suivant : l’IA peut accomplir des tâches impressionnantes, mais échouer sur un problème apparemment simple lorsque le contexte, les contraintes ou les critères de réussite ne lui sont pas communiqués.

2. Les trois piliers de la conférence

1 — Comprendre les types d’IA

L’IA regroupe plusieurs technologies, organisées en cercles imbriqués :

Intelligence artificielle : règles, recherche et prise de décision.

Apprentissage automatique : la machine apprend des régularités à partir de données.

Apprentissage profond : réseaux de neurones qui détectent des caractéristiques complexes.

IA générative : création de texte, d’images et de code.

ChatGPT appartient à la catégorie de l’IA générative. Il prédit les éléments suivants d'une séquence à partir de probabilités. Il génère une réponse plausible, mais ne garantit pas qu'elle soit vraie.

2 — Comprendre le fonctionnement de ChatGPT

La fabrication d'un grand modèle de langage repose sur trois étapes :

Pré-entraînement : apprendre à prédire le mot suivant à partir de vastes corpus de textes.

Ajustement supervisé : apprendre à produire des réponses à partir d'exemples de conversations.

Apprentissage par renforcement : améliorer les réponses grâce à des évaluations et à des rétroactions.

Deux moments sont à distinguer :

Entraînement : construction et ajustement du modèle.

Inférence : génération d'une réponse à chaque nouvelle demande.

Les réponses proviennent de deux sources possibles : les connaissances acquises pendant l'entraînement et les outils externes (Web, calcul, fichiers). Les paramètres du modèle ne se réentraînent pas pendant une conversation ordinaire.

3 — Bien utiliser l’IA : modèle ou agent

Le modèle mental proposé : considérer l’IA comme un stagiaire intelligent.

Il possède de vastes connaissances, mais :

Ne connaît pas automatiquement votre projet.

Dispose d'un contexte limité.

Peut chercher à satisfaire la demande plutôt qu'à remettre en question ses hypothèses.

Nécessite des instructions précises et une vérification des résultats.

3. La méthode centrale : six étapes

Explorer

Examiner les données, documents et informations disponibles avant de commencer.

Clarifier

Faire préciser le besoin et poser les questions nécessaires.

Définir

Reformuler le problème, les contraintes et les critères de réussite.

Comparer

Examiner plusieurs approches, leurs avantages et inconvénients, puis choisir.

Planifier

Définir les étapes, les vérifications et les points d'arrêt nécessitant une décision humaine.

Mettre en œuvre et vérifier

Exécuter le travail, documenter les preuves, vérifier les résultats et signaler les incertitudes.

Exemple d'application : analyser les écarts entre le budget et les résultats réels du troisième trimestre.

Au lieu de demander simplement « Explique les écarts du T3 », on demande à l'IA d'explorer les données, de clarifier le besoin, de définir les critères, de comparer les méthodes, de planifier l'analyse et de justifier chaque chiffre par sa source et son calcul.

4. Architecture et fonctionnement d'un agent IA

Un agent ajoute au modèle de langage une capacité d'action organisée autour d'un objectif.

1. DIRECTIVES HUMAINES

Objectif · Contexte · Contraintes · Critères de réussite

2. MODÈLE IA

Comprendre · Raisonner · Planifier

3. OUTILS ET ACTIONS

Web · Fichiers · Calculs · Tests · Systèmes externes

4. OBSERVATION ET VÉRIFICATION

Résultats · Preuves · Détection des erreurs · Incertitudes

5. VALIDATION HUMAINE

Révision · Décision · Autorisation d'agir

L'agent fonctionne selon une boucle : observer, agir, vérifier et recommencer dans le cadre établi.

5. Les principes de décision à retenir

Le contexte avant l'exécution : transmettre les documents, les connaissances, l'historique et les contraintes.

L'autonomie progressive : ne pas déléguer immédiatement une tâche complexe sans encadrement.

Les preuves avant la confiance : une réponse convaincante n'est pas nécessairement exacte.

Les points d'arrêt : conserver le contrôle humain aux étapes sensibles.

La responsabilité demeure humaine : déléguer le travail ne signifie pas déléguer sa responsabilité.

Trois niveaux d'utilisation :

Niveau | Utilisation

1. Question | Obtenir une information ou une explication

2. Tâche accompagnée | Réaliser un travail étape par étape

3. Résultat délégué | Confier un objectif avec vérifications et limites d'autonomie

6. Dépendances et outils mentionnés

Modèle de langage : ChatGPT ou autre LLM.

Sources de données : Web, documents, fichiers et données internes.

Outils d'exécution : calcul, navigation, tests et accès aux systèmes.

Cadre de travail : consignes, plans, critères et contexte partagé.

Contrôle : validation humaine et vérification indépendante.

GhosType : extension Chrome présentée comme facilitant l'application de la méthode des six étapes, notamment avec la commande /s2-clarify.

7. Conclusion — Le changement de paradigme

On passe de l'IA comme machine à écrire à l'IA comme partenaire de travail.

La véritable compétence n'est plus seulement de savoir poser une question à ChatGPT. Elle consiste à savoir :

Définir un problème.

Transmettre le contexte.

Structurer le travail.

Déléguer intelligemment.

Vérifier les résultats.

Conserver la responsabilité des décisions.

En une phrase : Un bon agent IA n'est pas simplement un modèle intelligent : c'est un modèle dirigé par un objectif clair, alimenté par le bon contexte, connecté aux bons outils et encadré par des mécanismes de vérification.

Validation de ma compréhension

Voici comment je comprends la portée de cette conférence :

La présentation n'est pas principalement un cours technique sur ChatGPT. C'est une méthode de gestion et de délégation du travail à l'intelligence artificielle. Elle enseigne d'abord ce qu'est l'IA et ses limites, puis propose une méthode opérationnelle pour transformer une demande humaine en travail structuré, exécutable et vérifiable par un agent.

Elle vise ultimement à faire évoluer l'utilisateur :

Utilisateur de l'IA → Directeur du travail de l'IA → Superviseur d'agents autonomes.

Est-ce bien cette interprétation que tu souhaites retenir comme fil conducteur de la fiche, ou veux-tu que l'accent soit davantage mis sur l'architecture technique et le fonctionnement concret des agents IA ?

## Step 2: `/s2-clarify`

### Sent

```text
Oui, c’est la bonne interprétation : une méthode pour diriger l’IA, pas un cours technique sur les agents.

---
Please ask me targeted multiple-choice questions to clarify my request and confirm your understanding, focusing on key areas of potential ambiguity.
```

### ChatGPT

Parfait. Pour finaliser une fiche synthèse réellement utile, je voudrais préciser quelques choix de contenu et de présentation.

Voici 6 questions ciblées. Tu peux répondre simplement avec les lettres (ex. : 1B, 2A, 3C).

1. Quel est l'objectif principal de la fiche ?

A. Comprendre et mémoriser les idées essentielles de la conférence.

B. Disposer d'une méthode concrète pour mieux diriger l'IA au quotidien.

C. Pouvoir transmettre et enseigner cette méthode à une équipe.

D. Transformer les idées en méthode de gestion et de délégation du travail.

2. À qui s'adresse principalement la fiche ?

A. À un utilisateur général de ChatGPT.

B. À un gestionnaire ou dirigeant.

C. À un professionnel qui utilise l'IA dans son travail.

D. À une équipe qui souhaite intégrer des agents IA dans ses processus.

3. Quelle place donner à la méthode des six étapes ?

A. Présenter les six étapes brièvement.

B. Détailler chaque étape avec son objectif et les bonnes questions à poser à l'IA.

C. En faire le cœur de la fiche, avec un exemple concret d'application.

D. Présenter les six étapes et les transformer en checklist opérationnelle.

4. Quel niveau de détail conserver sur les aspects techniques ?

A. Très peu : expliquer uniquement ce qui est nécessaire pour comprendre les limites de l'IA.

B. Modéré : distinguer modèle, IA générative, outils et agent.

C. Approfondi : conserver les notions d'entraînement, d'inférence, de mémoire et d'outils.

5. Quelle importance accorder à la supervision humaine ?

A. Mentionner simplement qu'il faut vérifier les réponses.

B. Insister sur les preuves, les sources et la validation des résultats.

C. Détailler les niveaux d'autonomie, les points d'arrêt et les responsabilités humaines.

D. Faire de la supervision humaine un principe central de toute la méthode.

6. Quel format final souhaites-tu ?

A. Une page très visuelle : schéma, mots-clés et principes.

B. Une page structurée : objectif, méthode, principes et conclusion.

C. Une fiche pratique : méthode, checklist et exemples de prompts.

D. Une fiche de référence : synthèse conceptuelle et méthode opérationnelle.

Ma compréhension actuelle : la fiche doit surtout permettre de retenir et d'appliquer une idée fondamentale : la compétence clé n'est pas de poser de meilleures questions à l'IA, mais de mieux définir, cadrer, diriger et vérifier le travail qu'on lui confie.

Les notions techniques doivent servir cette méthode, et non devenir le sujet principal.

## Step 3: `/s3-define`

### Sent

```text
1B 2C 3C 4A 5B 6B

---
Please define the problem clearly:
- State the problem in one sentence
- Explain why it matters (impact)
- List constraints and context
- Define success criteria
- List assumptions or unknowns
```

### ChatGPT

Définition du problème — Fiche synthèse de la conférence
1. Problème en une phrase

Les utilisateurs professionnels savent interroger l'IA, mais ne savent pas toujours lui transmettre suffisamment de contexte, structurer le travail à réaliser et vérifier ses résultats pour obtenir une aide réellement utile et fiable au quotidien.

2. Pourquoi ce problème est important (impact)

Une mauvaise utilisation de l'IA entraîne plusieurs conséquences :

Perte de temps : réponses imprécises, échanges répétitifs et corrections successives.

Résultats décevants : l'IA peut échouer sur un problème simple faute de contexte.

Risque d'erreur : une réponse convaincante peut être incorrecte ou reposer sur des suppositions.

Sous-exploitation du potentiel : l'utilisateur se limite à poser des questions au lieu de déléguer des tâches.

Responsabilité mal maîtrisée : les utilisateurs peuvent accorder trop d'autonomie à l'IA sans mécanisme de contrôle.

L'enjeu est donc de passer d'une utilisation ponctuelle de l'IA à une véritable capacité de collaboration et de délégation.

3. Contraintes et contexte

Dimension | Contrainte ou contexte

Connaissance | L'utilisateur ne connaît pas nécessairement le fonctionnement de l'IA.

Contexte | L'IA ne connaît pas automatiquement le projet, les objectifs et l'historique.

Instructions | Une demande vague produit souvent un résultat approximatif.

Fiabilité | L'IA peut générer des informations plausibles mais fausses.

Autonomie | Les tâches complexes nécessitent un cadre et des points de contrôle.

Responsabilité | La décision et la validation finales restent humaines.

Temps | La méthode doit être applicable dans le travail quotidien sans devenir trop lourde.

Contexte de référence : la conférence propose une méthode de direction de l'IA fondée sur six étapes : explorer, clarifier, définir, comparer, planifier, mettre en œuvre et vérifier.

4. Critères de réussite

La démarche sera réussie si un professionnel est capable de :

Formuler clairement le résultat qu'il attend de l'IA.

Fournir le contexte, les documents et les contraintes nécessaires.

Décomposer un problème complexe en étapes structurées.

Faire clarifier les ambiguïtés avant de lancer le travail.

Comparer les solutions proposées avant de choisir une approche.

Déléguer une tâche avec des critères de réussite explicites.

Vérifier les résultats à partir de preuves plutôt que de leur apparente crédibilité.

Résultat attendu : obtenir des réponses plus pertinentes, réduire les allers-retours inutiles et confier progressivement des tâches plus complexes à l'IA, sans perdre le contrôle.

5. Hypothèses et éléments à clarifier

Hypothèses retenues | Éléments inconnus

L'IA est déjà accessible aux professionnels. | Leur niveau réel de maîtrise de l'IA.

Le principal obstacle est la qualité du cadrage. | Les types de tâches les plus fréquemment déléguées.

Une méthode simple peut améliorer les résultats. | Les outils et plateformes utilisés.

Les six étapes sont applicables à différents métiers. | Le niveau d'autonomie acceptable selon les tâches.

La validation humaine est indispensable pour les résultats sensibles. | Les règles de confidentialité et de gouvernance propres à chaque organisation.

Synthèse du problème à résoudre

Passer de l'utilisation de l'IA à sa direction efficace.

Il faut donner aux professionnels une méthode simple et reproductible pour transformer une demande imprécise en un travail bien défini, structuré, délégué et vérifié.

Le principe directeur :

Bien définir → Bien contextualiser → Bien diriger → Bien vérifier.

Cette définition constitue le cadrage de référence pour la fiche d'une page : une ressource pratique destinée aux professionnels, centrée sur la méthode des six étapes et illustrée par un exemple concret, avec un minimum de théorie technique.

## Step 4: `/s4-solutions`

### Sent

```text
Correction : le problème à résoudre, c’est la fiche elle-même. Faire tenir sur une page la méthode en six étapes, de façon assez claire pour qu’un professionnel puisse l’appliquer dès demain. Le contexte et les critères de réussite me conviennent.

---
Provide 3 distinct solutions to the problem.
For each solution, provide 3 pros and 3 cons.
Use first-level principles to identify the core of the problem.
From the analysis, recommend the most effective and simple solution that addresses the core of the problem.
```

### ChatGPT

Trois solutions pour concevoir la fiche synthèse d'une page

La correction change le cadrage : il ne s'agit pas de résoudre le problème de l'utilisation de l'IA, mais de concevoir un document d'une page qui transmet efficacement la méthode des six étapes et permet à un professionnel de l'appliquer dès le lendemain.

1. Analyse par premiers principes

Partons du besoin fondamental plutôt que de la structure de la conférence.

Un professionnel qui veut déléguer un travail à l'IA doit être capable de répondre à six questions :

Qu'est-ce que j'ai devant moi ?

Qu'est-ce que je dois vraiment résoudre ?

Quel résultat est-ce que je recherche ?

Quelle approche est la meilleure ?

Comment vais-je procéder ?

Comment saurai-je que le travail est correct ?

Ces six questions correspondent directement à la méthode de la conférence.

Le véritable défi est donc de transformer six étapes conceptuelles en six actions concrètes, compréhensibles et immédiatement utilisables.

Les contraintes de conception sont :

Une seule page.

Un langage professionnel, simple et direct.

Une progression logique.

Des exemples de formulations à utiliser avec l'IA.

Une place suffisante pour les critères de vérification.

Aucun développement technique superflu.

2. Trois solutions possibles
Solution A — La fiche méthodologique en six étapes
Approche directe

Une page organisée autour des six étapes, chacune comprenant un objectif et une formulation concrète à adresser à l'IA.

Étape | Action | Exemple de consigne

1. Explorer | Examiner les informations disponibles. | « Décris ce que contient ce document avant de l'analyser. »

2. Clarifier | Identifier les informations manquantes. | « Quelles questions dois-tu me poser avant de commencer ? »

3. Définir | Préciser le problème et le résultat attendu. | « Reformule l'objectif, les contraintes et les critères de réussite. »

4. Comparer | Examiner les solutions possibles. | « Propose trois approches avec leurs avantages et inconvénients. »

5. Planifier | Organiser le travail. | « Prépare un plan avec les étapes et les points de validation. »

6. Exécuter et vérifier | Réaliser et contrôler le résultat. | « Justifie chaque résultat par des preuves et signale tes incertitudes. »

Avantages

Très fidèle à la conférence.

Facile à comprendre et à mémoriser.

Directement applicable avec ChatGPT ou un autre assistant.

Inconvénients

Peut ressembler à une simple liste de tâches.

Explique peu les relations entre les étapes.

Ne montre pas suffisamment comment adapter l'autonomie de l'IA.

Solution B — Le parcours visuel de délégation

Une page présentée comme un processus allant du problème initial au résultat vérifié.

PROBLÈME INITIAL

Une demande, un besoin, un objectif

1. Explorer

Examiner les informations

2. Clarifier

Poser les questions

3. Définir

Cadrer le résultat

4. Comparer

Choisir une approche

5. Planifier

Organiser l'exécution

6. Exécuter et vérifier

Produire et contrôler

RÉSULTAT VALIDÉ

Preuves · Vérifications · Décision humaine

Avantages

Rend la logique globale immédiatement visible.

Facilite la mémorisation du processus.

Met en évidence le passage du problème au résultat.

Inconvénients

Moins d'espace pour expliquer les consignes.

Risque de privilégier le graphisme au détriment de l'application.

Peut donner l'impression que toutes les étapes sont toujours linéaires.

Solution C — La fiche pratique avec un exemple fil rouge

Une page construite autour d'un seul cas professionnel : analyser les écarts entre le budget et les résultats réels du trimestre.

Chaque étape présente :

Ce que le professionnel doit faire.

Ce qu'il doit demander à l'IA.

Ce qu'il doit obtenir avant de passer à la suite.

Avantages

Très concrète et pédagogique.

Montre comment appliquer réellement la méthode.

Permet de comprendre la progression et les décisions à prendre.

Inconvénients

L'exemple peut sembler éloigné de certains métiers.

Prend davantage de place.

Peut être interprétée comme une méthode réservée à l'analyse de données.

3. Comparaison des solutions

Critère | A. Méthodologique | B. Visuelle | C. Exemple

Clarté | Excellente | Excellente | Très bonne

Application immédiate | Excellente | Bonne | Excellente

Mémorisation | Très bonne | Excellente | Très bonne

Universalité | Excellente | Excellente | Moyenne

Respect d'une page | Excellent | Excellent | Plus difficile

4. Recommandation

Solution
recommandée
 Solution A enrichie d'éléments des solutions B et C.

C'est le meilleur compromis entre simplicité, clarté et utilité immédiate.

Je recommande une fiche méthodologique en six étapes, avec une présentation visuelle du parcours et un exemple professionnel court qui illustre la méthode.

La structure serait la suivante :

DIRIGER L'IA EN 6 ÉTAPES

Une méthode pratique pour transformer un besoin en travail structuré et vérifié.

1. EXPLORER — Comprendre ce qu'on a.

2. CLARIFIER — Identifier ce qui manque.

3. DÉFINIR — S'entendre sur le résultat attendu.

4. COMPARER — Choisir la meilleure approche.

5. PLANIFIER — Organiser le travail et les contrôles.

6. EXÉCUTER ET VÉRIFIER — Produire, justifier et contrôler.

Pour chaque étape :

Mon action

Ma consigne à l'IA

Le résultat attendu

RÈGLE D'OR

Une réponse assurée n'est pas une preuve. Exigez des sources, des calculs et des éléments vérifiables. Vous restez responsable de la validation.

Pourquoi cette solution ?

Elle répond au cœur du problème : le lecteur ne doit pas seulement comprendre la méthode, il doit pouvoir s'en servir.

Le principe de conception est simple :

Une étape = une intention claire + une action concrète + une consigne réutilisable.

L'exemple professionnel sert à montrer comment les six étapes s'enchaînent, sans monopoliser la page.

5. Décision de conception à confirmer

Je propose de retenir cette combinaison pour produire la fiche finale.

Souhaites-tu que l'exemple fil rouge soit :

A. L'analyse d'écarts budgétaires du T3, comme dans la conférence.

B. La préparation d'une décision professionnelle.

C. La réalisation d'un rapport ou d'une analyse.

D. Un exemple volontairement générique, applicable à tous les métiers.

Mon conseil : D, avec une petite illustration inspirée de l'analyse budgétaire. Cela préservera l'universalité de la fiche tout en la rendant concrète.

## Step 5: `/s5-plan`

### Sent

```text
Je retiens ta recommandation : la solution A enrichie de B et C. Pour l’exemple, A : les écarts budgétaires du T3, comme dans la conférence, parce que c’est celui que le public vient de voir.

---
Create an implementation plan:
- Define scope and deliverables
- Lay out phased, testable steps
- Identify risks and mitigations
- Specify tests and validation criteria
- Add checkpoints if useful
- State the first concrete action
```

### ChatGPT

Plan de réalisation — Fiche synthèse « Diriger l'IA en 6 étapes »
1. Périmètre et livrables

Objectif : produire une fiche professionnelle d'une page qui permet à un utilisateur de comprendre et d'appliquer dès le lendemain la méthode des six étapes présentée par Evans Castonguay.

Livrable principal

Une fiche synthèse d'une page, structurée autour de trois dimensions :

Méthode : les six étapes dans leur ordre logique.

Présentation visuelle : parcours graphique du problème initial au résultat vérifié.

Application : exemple fil rouge de l'analyse des écarts budgétaires du T3.

Chaque étape comportera trois éléments :

L'intention : pourquoi cette étape existe.

L'action : ce que le professionnel doit faire.

La consigne : ce qu'il peut demander concrètement à l'IA.

Éléments à conserver

Le contexte avant l'exécution.

Les questions de clarification.

La définition des critères de réussite.

La comparaison des approches.

La planification avec points de contrôle.

La vérification des preuves et la responsabilité humaine.

Éléments à exclure

Les détails techniques sur l'entraînement des modèles.

L'histoire des différentes catégories d'IA.

La biographie du conférencier.

Les explications détaillées sur l'architecture des agents.

2. Réalisation par phases

Phase 1 — Structurer le contenu

Livrable : structure éditoriale

Définir le titre et le message central.

Organiser les six étapes.

Identifier pour chacune l'intention, l'action et la consigne.

Définir la place de l'exemple budgétaire.

Test : les six étapes sont-elles compréhensibles sans consulter la présentation originale ?

Phase 2 — Construire l'exemple fil rouge

Livrable : exemple opérationnel

Utiliser le scénario : le comité veut comprendre les écarts entre budget et réel du T3 d'ici jeudi.

Décliner les six étapes sur ce cas :

Explorer le fichier budgétaire.

Clarifier les attentes du comité.

Définir les écarts à expliquer.

Comparer les méthodes d'analyse.

Planifier les calculs et validations.

Produire le commentaire avec sources et preuves.

Test : chaque étape doit produire un résultat identifiable qui permet de passer à la suivante.

Phase 3 — Concevoir la fiche

Livrable : première maquette

Organiser la page en trois zones :

En-tête : titre et promesse.

Corps : six étapes présentées comme un parcours visuel.

Pied de page : exemple budgétaire, règle d'or et responsabilité humaine.

Test : le document tient sur une page et reste lisible à l'écran et à l'impression.

Phase 4 — Vérifier le contenu

Livrable : version validée

Vérifier la fidélité à la conférence.

Vérifier l'ordre des six étapes.

Vérifier la cohérence des consignes proposées.

Vérifier que les preuves et les contrôles sont suffisamment présents.

Supprimer les répétitions et le jargon.

Test : un professionnel peut comprendre la méthode sans explication orale supplémentaire.

Phase 5 — Finaliser et livrer

Livrable : fiche définitive

Corriger la mise en page.

Uniformiser le vocabulaire.

Produire une version PDF imprimable.

Vérifier le rendu final.

Test : une page A4, lisible, autonome et immédiatement utilisable.

3. Risques et mesures préventives

Risque | Mesure de mitigation

Trop de contenu pour une page | Limiter chaque étape à trois éléments courts.

Fiche trop théorique | Inclure une consigne concrète pour chaque étape.

Exemple trop envahissant | Utiliser l'exemple budgétaire comme fil rouge, sans répéter toute l'analyse.

Confusion entre étapes | Donner à chacune un objectif et un résultat distincts.

Trop de jargon technique | Employer le vocabulaire professionnel courant.

Oubli de la validation humaine | Réserver un espace visible aux preuves et aux contrôles.

Méthode perçue comme rigide | Préciser que le niveau de détail dépend de la complexité et du risque de la tâche.

4. Tests et critères de validation

La fiche sera considérée comme réussie si elle satisfait les critères suivants.

Grille de validation

0/8 validés
Une seule page A4, sans débordement.
Format
Les six étapes sont présentes et dans le bon ordre.
Fidélité
Chaque étape explique quoi faire et quoi demander à l'IA.
Application
L'exemple budgétaire illustre les six étapes.
Cohérence
Les consignes peuvent être copiées et adaptées.
Utilité
Les sources, preuves et vérifications sont explicites.
Fiabilité
La responsabilité humaine est clairement rappelée.
Contrôle
Un professionnel comprend la fiche sans revoir les diapositives.
Autonomie
5. Points de contrôle

Point | Moment | Décision attendue

Jalon 1 | Après structuration | Valider le contenu des six étapes.

Jalon 2 | Après l'exemple | Valider la pertinence du fil rouge budgétaire.

Jalon 3 | Après la maquette | Valider la lisibilité et la densité.

Jalon 4 | Avant livraison | Valider la fidélité, l'exactitude et le format.

6. Première action concrète

Commencer par rédiger le contenu éditorial des six étapes avant de travailler le graphisme.

C'est le point déterminant : si chaque étape tient en quelques lignes tout en permettant de passer à l'action, la fiche fonctionnera.

Je propose de retenir cette règle de rédaction :

Pour chaque étape :

Objectif : ce que je cherche à accomplir.

Action : ce que je fais concrètement.

Prompt : ce que je demande à l'IA.

Résultat attendu : ce que je dois obtenir avant de poursuivre.

Décision de lancement

Le périmètre, le format, la méthode et l'exemple sont maintenant définis.

La prochaine production est la version éditoriale complète de la fiche, avant sa mise en page graphique.

Prêt pour la rédaction

## Step 6: `/s6-implement`

### Sent

```text
J’approuve le plan, avec une modification : livre la fiche ici, en texte, sans la phase de mise en page graphique ni de PDF.

---
Implement the solution using a step-by-step approach:

For each phase:
1. Understand: Explain the current state and what needs to change
2. Implement: Write the complete solution for this phase
3. Validate: Verify the implementation is correct and handles edge cases
4. Summarize: State what was done and what comes next

Repeat for each phase until the full solution is delivered.
Make sure each step is complete and validated before moving on.
```

### ChatGPT

Fiche synthèse — Diriger l'IA en 6 étapes

MÉTHODE PRATIQUE POUR LES PROFESSIONNELS · D'APRÈS LA CONFÉRENCE D'EVANS CASTONGUAY

Objectif : transformer une demande en travail structuré, délégué et vérifié.

Phase 1 — Comprendre et structurer la méthode

Comprendre. Le besoin est de retenir les six étapes de la conférence, sans transformer la fiche en cours technique. Chaque étape doit répondre à une question pratique et conduire à un résultat identifiable.

Mettre en œuvre. Voici la méthode opérationnelle :

Étape | Intention | Résultat attendu

1. Explorer | Comprendre les informations disponibles. | Une vue claire des données et documents.

2. Clarifier | Identifier les besoins et informations manquantes. | Un problème mieux compris.

3. Définir | Préciser l'objectif, les contraintes et la réussite. | Un mandat explicite.

4. Comparer | Examiner plusieurs approches. | Une approche choisie et justifiée.

5. Planifier | Organiser le travail et les contrôles. | Un plan d'exécution validé.

6. Mettre en œuvre et vérifier | Réaliser le travail et contrôler les résultats. | Un résultat documenté et vérifiable.

Valider.

Les six étapes sont présentes et dans le bon ordre.

Chaque étape possède une intention distincte.

La méthode couvre le travail depuis l'exploration jusqu'à la validation.

Bilan. La structure est établie. Elle devient le fil conducteur de la fiche.

Phase 2 — Appliquer la méthode à un cas concret

Comprendre. L'exemple doit reprendre le scénario présenté pendant la conférence : le comité souhaite comprendre les écarts entre le budget et les résultats réels du T3 d'ici jeudi.

Mettre en œuvre.

Déclinaison des six étapes : les écarts budgétaires du T3

SCÉNARIO ILLUSTRATIF — Le comité veut comprendre les écarts budget/réel du T3 d'ici jeudi.

1. EXPLORER — Comprendre avant de calculer

Action : fournir les fichiers et demander à l'IA d'en examiner le contenu.

Prompt : « Décris le contenu de ce fichier, sa structure, les données disponibles et les éventuelles anomalies. Ne fais aucun calcul pour l'instant. »

Résultat attendu : inventaire des données et problèmes à clarifier.

2. CLARIFIER — Poser les bonnes questions

Action : préciser les attentes du comité et les zones d'ambiguïté.

Prompt : « Avant de commencer, pose-moi jusqu'à cinq questions pour comprendre les attentes, le périmètre et les définitions des écarts. »

Résultat attendu : besoin clarifié, hypothèses explicites.

3. DÉFINIR — Cadrer le mandat

Action : s'entendre sur le travail à produire et les critères de réussite.

Prompt : « Reformule le problème en une phrase. Précise le périmètre, les contraintes, les livrables et les critères de réussite. »

Résultat attendu : mandat clair et partagé.

4. COMPARER — Choisir la bonne approche

Action : examiner différentes façons d'analyser les écarts.

Prompt : « Propose trois approches pour analyser les écarts budgétaires du T3. Présente les avantages et les inconvénients de chacune, puis recommande la plus simple et la plus pertinente. »

Résultat attendu : approche retenue par le professionnel.

5. PLANIFIER — Organiser le travail

Action : définir les étapes, les vérifications et les moments où une décision humaine est nécessaire.

Prompt : « Prépare un plan d'analyse précisant les étapes, les données nécessaires, les vérifications et les points d'arrêt avant toute conclusion. »

Résultat attendu : plan de travail approuvé.

6. METTRE EN ŒUVRE ET VÉRIFIER — Produire avec des preuves

Action : faire réaliser l'analyse et contrôler les résultats importants.

Prompt : « Réalise l'analyse selon le plan. Pour chaque chiffre, indique la source et le calcul. Signale les données manquantes, tes hypothèses et tes incertitudes. Ne finalise pas le rapport sans signaler les points nécessitant ma validation. »

Résultat attendu : analyse documentée, vérifiable et prête à être présentée au comité.

Valider. Le scénario traverse les six étapes et produit un livrable concret : une analyse des écarts budgétaires accompagnée de preuves, avant présentation au comité.

Bilan. L'exemple rend la méthode applicable sans ajouter de théorie technique.

Phase 3 — Produire la fiche définitive

Comprendre. Il faut maintenant condenser la méthode et son exemple pour obtenir un document autonome. La priorité est l'utilité immédiate, pas l'exhaustivité.

Mettre en œuvre. Voici la fiche finale, dans son format textuel.

DIRIGER L'IA EN 6 ÉTAPES

Une méthode pratique pour transformer un besoin en travail structuré, délégué et vérifié.

Le principe : l'IA est un collaborateur intelligent, mais elle ne connaît pas automatiquement votre contexte. Plus votre demande est précise et mieux le travail est encadré, meilleurs seront les résultats.

LA MÉTHODE

Étape | Ce que vous faites | Ce que vous demandez à l'IA

1. EXPLORER | Examinez les documents, les données et les informations disponibles. | « Décris ce que contient ce fichier avant de faire quoi que ce soit. »

2. CLARIFIER | Identifiez les ambiguïtés et les informations manquantes. | « Avant de commencer, quelles questions dois-tu me poser ? »

3. DÉFINIR | Précisez l'objectif, le périmètre, les contraintes et les critères de réussite. | « Reformule le problème, les contraintes et les résultats attendus. »

4. COMPARER | Examinez plusieurs solutions et choisissez la plus pertinente. | « Propose trois approches, leurs avantages et inconvénients. Recommande la plus simple. »

5. PLANIFIER | Organisez les étapes, les contrôles et les décisions humaines. | « Prépare un plan avec les étapes, les vérifications et les points d'arrêt. »

6. EXÉCUTER ET VÉRIFIER | Déléguez le travail, examinez les preuves et contrôlez les résultats. | « Pour chaque résultat, indique la source et le calcul. Signale tes doutes et tes limites. »

APPLICATION — ANALYSER LES ÉCARTS BUDGÉTAIRES DU T3

Objectif : préparer pour jeudi une explication des écarts entre le budget et les résultats réels.

Explorer : examiner le fichier budgétaire sans calculer.

Clarifier : comprendre les attentes du comité et les écarts à expliquer.

Définir : fixer le périmètre, les livrables et les critères de réussite.

Comparer : examiner trois méthodes d'analyse et en choisir une.

Planifier : établir le plan de calcul, d'analyse et de validation.

Exécuter et vérifier : produire les explications, documenter les sources et recalculer soi-même les trois plus grands écarts.

LES 4 RÈGLES D'OR

Donnez le contexte : documents, exemples, historique, contraintes et connaissances utiles.

Ne présumez pas que l'IA sait : demandez-lui de clarifier avant d'agir.

Exigez des preuves : une réponse assurée n'est pas une preuve.

Gardez le contrôle : validez les chiffres, les conclusions et les décisions sensibles.

LE BON NIVEAU DE DÉLÉGATION

Question : « Explique-moi cet indicateur. »

Travail accompagné : « Analysons ensemble les écarts du T3. »

Résultat délégué : « Prépare le commentaire des écarts, preuves à l'appui. Arrête-toi avant l'envoi. »

L'autonomie se gagne avec des preuves.

À RETENIR : Déléguer le travail ne transfère pas la responsabilité. Vous dirigez, l'IA contribue, vous validez.

Phase 4 — Validation finale

Comprendre. La fiche doit être suffisamment complète pour être utilisée sans la conférence, mais suffisamment courte pour tenir sur une page.

Valider.

Critère | Résultat

Six étapes fidèles à la conférence | Validé

Ordre logique respecté | Validé

Une consigne réutilisable par étape | Validé

Exemple budgétaire intégré | Validé

Preuves et responsabilité humaine | Validé

Théorie technique superflue éliminée | Validé

Livraison en texte, sans PDF ni maquette | Respecté

Point d'attention : la longueur est compatible avec une page A4 sous une présentation compacte (corps de texte autour de 9 à 10 points, marges raisonnables). La pagination physique reste à vérifier dans un logiciel de traitement de texte.

Bilan de réalisation

La fiche est rédigée. Elle comprend :

La méthode des six étapes.

Une consigne pratique pour chacune.

Un exemple professionnel directement tiré de la conférence.

Quatre règles d'or.

Trois niveaux de délégation.

Le principe fondamental de responsabilité humaine.

Le résultat recherché est atteint sur le plan éditorial : un professionnel peut reprendre la méthode dès demain, avec une demande réelle et son assistant IA habituel.

La prochaine étape éventuelle sera de tester la fiche auprès d'un professionnel qui n'a pas assisté à la conférence, afin de vérifier qu'il arrive à appliquer les six étapes sans accompagnement.
