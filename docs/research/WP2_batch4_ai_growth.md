# WP2 — Batch 4 : comment l'IA a grandi, 2006 → 2026 (faits vérifiés)
*Ahmed · Nuit de l'Info 2026. Lot « fil rouge » : l'IA obscure du sujet est la narratrice du musée. Ce lot raconte, avec des sources d'origine, d'où elle vient et à quelle vitesse elle a grandi.*

**Règle de ce fichier** : aucun chiffre sans source ouverte. Les sources sont les articles scientifiques, les laboratoires, le Prix Nobel, la Commission européenne. Quand je ne connais pas un chiffre, je l'écris : **non publié** ou **non vérifié**. Les métriques ne sont pas comparables entre elles : un graphique = une seule métrique.

Statut : **lu** = page ouverte et fait confirmé · **secondaire** = source non primaire (à remplacer si possible).

---

## A. Événements (15 nouveaux)
Même format que les lots 1–3. `domain` = `computing` pour tous.

| id proposé | year | title_fr | title_en | kind | summary_fr | source | statut |
|---|---|---|---|---|---|---|---|
| e2006_deep_belief_nets | 2006 | Réapprendre à entraîner des réseaux profonds | Teaching deep networks again | discovery | Geoffrey Hinton, Simon Osindero et Yee-Whye Teh publient dans Neural Computation une méthode qui entraîne un réseau profond couche par couche. Sur un test de chiffres manuscrits (MNIST), il atteint 1,25 % d'erreur, contre 1,4 % pour une machine à vecteurs de support. | https://www.cs.utoronto.ca/~hinton/absps/ncfast.pdf | **lu** |
| e2011_watson | 2011 | Watson gagne à Jeopardy! | Watson wins Jeopardy! | invention | En février 2011, le système d'IBM bat Brad Rutter et Ken Jennings, les deux plus grands champions du jeu. Watson tournait sur 90 serveurs et 2 880 cœurs de processeur. | https://www.ibm.com/history/watson-jeopardy | **lu** |
| e2011_siri | 2011 | Une voix répond depuis la poche | A voice answers from your pocket | invention | Le 4 octobre 2011, Apple présente Siri avec l'iPhone 4S, en vente aux États-Unis le 14 octobre. Issu d'un projet de recherche financé par la DARPA à SRI International, l'assistant comprend l'anglais, le français et l'allemand. | https://www.technologyreview.com/2011/10/04/21478/apples-new-iphone-would-like-to-talk/ | **lu** |
| e2012_alexnet | 2012 | AlexNet change la vision par ordinateur | AlexNet changes computer vision | discovery | Un réseau d'environ 60 millions de paramètres et 650 000 neurones, entraîné sur deux cartes graphiques GTX 580, atteint 15,3 % d'erreur (top-5) au concours ImageNet 2012. Le deuxième du concours est à 26,2 %. | https://courses.cs.duke.edu/fall16/compsci527/papers/Krizhevsky%20et%20al%20DNN%20ImageNet%202012.pdf | **lu** |
| e2014_gan | 2014 | Deux réseaux qui s'affrontent pour créer | Two networks compete to create | invention | Le 10 juin 2014, Ian Goodfellow, Yoshua Bengio et leurs collègues proposent les réseaux antagonistes génératifs : un générateur produit des échantillons, un discriminateur tente de les distinguer des vrais. | https://arxiv.org/abs/1406.2661 | **lu** |
| e2015_resnet | 2015 | Des réseaux 152 couches de profondeur | Networks 152 layers deep | invention | Publié le 10 décembre 2015, ResNet atteint 152 couches, soit 8 fois plus que les réseaux VGG, avec une complexité plus faible. Un ensemble gagne ImageNet 2015 avec 3,57 % d'erreur. | https://arxiv.org/abs/1512.03385v1 | **lu** |
| e2018_bert | 2018 | BERT lit le texte dans les deux sens | BERT reads text both ways | invention | Soumis le 11 octobre 2018, BERT atteint 80,5 % sur le test GLUE (+7,7 points), 86,7 % sur MultiNLI et un F1 de 93,2 sur SQuAD 1.1. | https://arxiv.org/abs/1810.04805 | **lu** |
| e2019_gpt2 | 2019 | GPT-2 : un modèle trop puissant pour être publié d'un coup ? | GPT-2: too capable to release all at once? | invention | Le 14 février 2019, OpenAI présente GPT-2 (1,5 milliard de paramètres), entraîné à prédire le mot suivant sur 40 Go de texte web. Elle publie d'abord une version réduite, puis les versions plus grandes par étapes. | https://openai.com/index/better-language-models/ | **lu** |
| e2020_gpt3 | 2020 | GPT-3 : 175 milliards de paramètres | GPT-3: 175 billion parameters | invention | Posté le 28 mai 2020, l'article décrit un modèle de 175 milliards de paramètres, soit 10 fois plus que tout modèle de langage dense précédent. | https://arxiv.org/abs/2005.14165 | **lu** |
| e2022_stable_diffusion | 2022 | Générer des images sur son propre ordinateur | Generating images on your own machine | invention | Le 22 août 2022, Stability AI publie les poids et le code de Stable Diffusion, qui tourne avec 6,9 Go de mémoire vidéo, sous la licence Creative ML OpenRAIL-M qui autorise un usage commercial. | https://stability.ai/blog/stable-diffusion-public-release | **lu** (l'année vient de l'URL de la recherche : 2022/08/23) |
| e2023_gpt4 | 2023 | GPT-4 passe un examen du barreau simulé | GPT-4 passes a simulated bar exam | invention | Le rapport technique, soumis le 15 mars 2023, présente un modèle qui accepte images et texte et obtient un score « autour des 10 % meilleurs » à un examen du barreau simulé. Le nombre de paramètres n'est pas publié. | https://arxiv.org/abs/2303.08774 | **lu** |
| e2024_nobel_physics | 2024 | Un Nobel de physique pour les réseaux de neurones | A physics Nobel for neural networks | human | John Hopfield et Geoffrey Hinton reçoivent le prix Nobel de physique 2024 « pour des découvertes et inventions fondamentales qui permettent l'apprentissage automatique avec des réseaux de neurones artificiels ». | https://www.nobelprize.org/prizes/physics/2024/press-release/ | **lu** |
| e2024_eu_ai_act | 2024 | L'Europe adopte une loi sur l'IA | Europe adopts an AI law | human | Le 1er août 2024 entre en vigueur le règlement européen sur l'IA, qui classe les systèmes en quatre niveaux de risque. Les règles pour les modèles d'IA à usage général s'appliquent 12 mois plus tard ; de nouvelles règles de transparence prennent effet le 2 août 2026. | https://commission.europa.eu/news/ai-act-enters-force-2024-08-01_en | **lu** |
| e2025_deepseek_r1 | 2025 | DeepSeek-R1 : apprendre à raisonner par renforcement | DeepSeek-R1: learning to reason by reinforcement | discovery | Soumis le 22 janvier 2025, l'article montre qu'un modèle peut développer des comportements de vérification et d'auto-réflexion grâce à l'apprentissage par renforcement, sans exemples de raisonnement écrits par des humains. Il est ensuite publié dans Nature (vol. 645, 2025). | https://arxiv.org/abs/2501.12948 | **lu** |
| e2025_imo_gold | 2025 | Une IA au niveau de l'or aux Olympiades de mathématiques | An AI reaches gold level at the Math Olympiad | discovery | Le 21 juillet 2025, Gemini Deep Think obtient 35 points sur 42 aux Olympiades internationales de mathématiques, dans le temps imparti de 4 h 30, en langage naturel. En 2024, des systèmes avaient atteint 28 points (argent) mais avec des problèmes traduits par des experts et 2 à 3 jours de calcul. | https://deepmind.google/blog/advanced-version-of-gemini-with-deep-think-officially-achieves-gold-medal-standard-at-the-international-mathematical-olympiad/ | **lu** |

**Déjà dans les lots précédents (à garder dans le fil de l'IA)** : e2016_alphago (lot 3), e2017_transformer (lot 1), e2020_alphafold (lot 1), e2022_chatgpt (lot 3), e2024_nobel_chemistry (lot 2).

---

## B. Courbes : les chiffres de croissance vérifiés
Un tableau = une métrique. Ne pas les mélanger dans un même graphique.

### B1. Taille des modèles de langage (paramètres) — *seulement les points vérifiés*
| année | modèle | paramètres | source |
|---|---|---|---|
| 2012 | AlexNet (vision, pas un modèle de langage) | ≈ 60 millions | article Krizhevsky et al. |
| 2019 | GPT-2 | 1,5 milliard | OpenAI |
| 2020 | GPT-3 | 175 milliards | arXiv 2005.14165 |
| 2023 | GPT-4 | **non publié** | arXiv 2303.08774 |

Calcul (le mien, à signaler dans l'interface) : 175 milliards / 60 millions ≈ 2 900 fois plus de paramètres entre 2012 et 2020. AlexNet est un modèle de vision : ne pas le présenter comme un modèle de langage. BERT (2018), non cité ici : je n'ai pas ouvert son nombre de paramètres.

### B2. Puissance de calcul d'entraînement — Epoch AI
| période | doublement | source |
|---|---|---|
| avant l'apprentissage profond | environ 20 mois (suit la loi de Moore) | Epoch AI |
| ère de l'apprentissage profond (vers 2010–2012) | environ 6 mois | Epoch AI |
| ère des modèles à grande échelle (vers 2015–2016) | environ 10 mois, avec 100 à 1 000 fois plus de calcul que la tendance | Epoch AI |
| depuis 2010 | environ 10 milliards de fois plus de calcul | Epoch AI |

Source : https://epoch.ai/blog/compute-trends — **lu**. Les auteurs précisent que ce découpage est « spéculatif » et que le chiffre est inférieur aux 3,4 mois avancés par une étude de 2018. Le travail s'appuie sur plus de 120 modèles et son horizon est celui de l'article, pas 2026.

### B3. Une même épreuve, des scores qui montent
| épreuve | avant | après | source |
|---|---|---|---|
| ImageNet, erreur top-5 | 26,2 % (2e du concours 2012) | 15,3 % (AlexNet, 2012) puis 3,57 % (ResNet, 2015) | articles AlexNet et ResNet |
| Olympiades de maths (points sur 42) | 28 (2024, argent) | 35 (2025, or) | DeepMind |

### B4. Usage et infrastructure — **secondaire** (rapport Stanford AI Index 2026, via un résumé de l'UNU)
- L'IA générative a atteint 53 % d'adoption mondiale en trois ans.
- La capacité de calcul mondiale pour l'IA a grandi de 3,3 fois par an depuis 2022 (17,1 millions d'équivalents H100).
- L'exactitude des agents sur le test OSWorld est passée d'environ 12 % à 66,3 %.
- Source de lecture : https://c3.unu.edu/blog/2026-stanford-ai-index-report-takeaways — **à remplacer par le rapport officiel du Stanford HAI avant de l'afficher**.

---

## C. Liens proposés pour le graphe
| from | to | type | note |
|---|---|---|---|
| e2017_transformer | e2018_bert | led_to | Le titre de BERT dit « Deep Bidirectional Transformers ». À citer avec l'article. |
| e2017_transformer | e2023_gpt4 | led_to | Le rapport GPT-4 le décrit comme un modèle de type Transformer. |
| e2012_alexnet | e2015_resnet | led_to | **À confirmer** : ResNet est évalué sur ImageNet et se compare à VGG ; la filiation doit être citée. |
| e2006_deep_belief_nets | e2024_nobel_physics | led_to | **À confirmer** : le Nobel cite les réseaux de neurones, et Hinton est co-auteur de l'article de 2006. |
| e2016_alphago | e2020_alphafold | led_to | **À confirmer** (même laboratoire). |
| e2019_gpt2 | e2020_gpt3 | led_to | Même famille de modèles et même laboratoire ; la source GPT-3 doit citer GPT-2. |
| e2022_chatgpt | e2024_eu_ai_act | led_to | **À confirmer** : le texte de loi parle de chatbots et de transparence, mais pas de cause directe. À présenter comme « réponse », pas comme conséquence prouvée. |

---

## D. À vérifier avant WP7 (liste courte)
1. **Stable Diffusion** : la page ne donne pas l'année ; elle vient de l'URL de recherche (août 2022). À confirmer.
2. **GPT-4** : la page indique la soumission du 15 mars 2023, pas la date de sortie publique du modèle.
3. **BERT / GPT-2 / GPT-3** : ne pas écrire qu'ils sont « basés sur le Transformer » sans citer leur article ; je n'ai confirmé que GPT-4.
4. **Stanford AI Index 2026** : remplacer la source UNU par le rapport officiel.
5. **ImageNet 2009** (le jeu de données) : non cherché ici ; à ajouter si le temps le permet, car il explique 2012.

## E. Idée pour le musée
- Une salle « La mémoire de l'IA obscure » : la narratrice du sujet montre d'où elle vient, de 2006 à 2026, avec les courbes B1 à B3.
- La partie 2027–2046 reste **fictive** (`fictional: true`). Ne jamais prolonger une courbe par un chiffre inventé ; si on trace une tendance, la marquer « extrapolation » et citer la période d'Epoch (doublement d'environ 6 à 10 mois), pas un chiffre précis pour 2046.
- L'accessibilité compte ici aussi : chaque courbe doit avoir son tableau de valeurs en HTML (c'est l'objet de ce fichier) et une phrase de description.
