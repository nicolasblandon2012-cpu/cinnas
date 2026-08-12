const {
    EmbedBuilder
} = require("discord.js");

const PREFIX =
    process.env.PREFIX || ".";

const EMOJIS = {
    blade: "<:8_blade:1536075833792532600>",
    icecream: "<a:01_iicream:1536090667527184414>",
    exclamation: "<a:1h_v_exclamationmark:1536099391503335424>",
    card: "<a:1h_card:1536099389657976925>",
    heart: "<a:02_hrt:1536090671201521758>",
    skull: "<a:1h_x_skull:1536099395919945841>"
};

function random(min, max) {
    return Math.floor(
        Math.random() *
            (max - min + 1)
    ) + min;
}

/*
    Resolves:

    @mention
    ID
    username
    username#discriminator
    nickname
    display name

    No argument = message.author
*/

async function resolveUser(message, input) {
    if (!message.guild) {
        return message.author;
    }

    if (!input) {
        return message.author;
    }

    const cleaned = input
        .replace(/^<@!?(\d+)>$/, "$1")
        .trim();

    // ID
    if (/^\d{15,25}$/.test(cleaned)) {
        const member =
            message.guild.members.cache.get(
                cleaned
            ) ||
            await message.guild.members.fetch(
                cleaned
            ).catch(() => null);

        return member?.user || null;
    }

    const lower =
        cleaned.toLowerCase();

    // Cache
    let member =
        message.guild.members.cache.find(
            member =>
                member.user.username.toLowerCase() === lower ||
                member.user.tag.toLowerCase() === lower ||
                member.displayName.toLowerCase() === lower ||
                member.nickname?.toLowerCase() === lower
        );

    if (member) {
        return member.user;
    }

    // Search guild members
    const fetched =
        await message.guild.members.fetch({
            query: cleaned,
            limit: 20
        }).catch(() => null);

    if (fetched) {
        member =
            fetched.find(
                member =>
                    member.user.username.toLowerCase() === lower ||
                    member.user.tag.toLowerCase() === lower ||
                    member.displayName.toLowerCase() === lower ||
                    member.nickname?.toLowerCase() === lower
            );
    }

    return member?.user || null;
}

const actions = {
    hug: [
        `${EMOJIS.heart} gives {user} a big hug ♡`,
        `${EMOJIS.heart} hugs {user} tightly ♡`,
        `${EMOJIS.icecream} wraps their arms around {user}!`
    ],

    kiss: [
        `${EMOJIS.heart} gives {user} a little kiss ♡`,
        `${EMOJIS.heart} kisses {user}!`,
        `${EMOJIS.heart} plants a kiss on {user}'s cheek ♡`
    ],

    pat: [
        `${EMOJIS.icecream} gently pats {user} ♡`,
        `${EMOJIS.heart} pats {user}'s head!`,
        `${EMOJIS.icecream} gives {user} headpats ✦`
    ],

    slap: [
        `${EMOJIS.blade} slaps {user}!`,
        `${EMOJIS.skull} bonks {user} with a pillow!`,
        `${EMOJIS.blade} gently slaps {user} ✦`
    ],

    bite: [
        `${EMOJIS.blade} bites {user}!`,
        `${EMOJIS.skull} takes a tiny bite out of {user}`,
        `${EMOJIS.icecream} nom nom... {user} got bitten`
    ],

    boop: [
        `${EMOJIS.icecream} boops {user}'s nose!`,
        `${EMOJIS.heart} boop! ✦ {user}`,
        `${EMOJIS.icecream} gives {user} a tiny boop`
    ],

    highfive: [
        `${EMOJIS.exclamation} high-fives {user}!`,
        `${EMOJIS.card} gives {user} a perfect high five!`,
        `${EMOJIS.exclamation} high five, {user}!`
    ],

    wave: [
        `${EMOJIS.icecream} waves at {user}!`,
        `${EMOJIS.heart} gives {user} a little wave ♡`,
        `${EMOJIS.exclamation} waves excitedly at {user}!`
    ],

    dance: [
        `${EMOJIS.icecream} starts dancing with {user}!`,
        `${EMOJIS.card} does a little dance!`,
        `${EMOJIS.exclamation} hits the dance floor with {user}!`
    ],

    laugh: [
        `${EMOJIS.icecream} laughs with {user}!`,
        `${EMOJIS.skull} can't stop laughing with {user}!`,
        `${EMOJIS.icecream} giggles uncontrollably ✦`
    ],

    cry: [
        `${EMOJIS.skull} cries with {user}...`,
        `${EMOJIS.skull} sheds a tear next to {user}...`,
        `${EMOJIS.heart} needs a hug from {user}...`
    ]
};

async function handleFun(message) {
    if (!message.guild) {
        return false;
    }

    if (!message.content.startsWith(PREFIX)) {
        return false;
    }

    const parts =
        message.content
            .trim()
            .split(/\s+/);

    const command =
        parts[0]
            .slice(PREFIX.length)
            .toLowerCase();

    const args =
        parts.slice(1);

    // ─────────────────────────
    // 8BALL
    // ─────────────────────────

    if (
        command === "8ball" ||
        command === "8b"
    ) {
        if (!args.length) {
            await message.reply(
                `${EMOJIS.skull} ask me something first!\n\`${PREFIX}8ball will i win?\``
            );

            return true;
        }

        const answers = [
            "yes ✦",
            "no ✦",
            "definitely!",
            "absolutely not.",
            "probably!",
            "probably not...",
            "maybe ♡",
            "ask me again later.",
            "the stars say yes ✦",
            "i wouldn't count on it...",
            "without a doubt!",
            "my sources say no."
        ];

        const answer =
            answers[
                random(
                    0,
                    answers.length - 1
                )
            ];

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.card} 8ball`
                    )
                    .addFields(
                        {
                            name: "question",
                            value:
                                args.join(" ")
                        },
                        {
                            name: "answer",
                            value: answer
                        }
                    )
            ]
        });

        return true;
    }

    // ─────────────────────────
    // COINFLIP
    // ─────────────────────────

    if (
        command === "coinflip" ||
        command === "coin"
    ) {
        const result =
            Math.random() < 0.5
                ? "heads"
                : "tails";

        await message.reply(
            `${EMOJIS.card} the coin landed on **${result}**!`
        );

        return true;
    }

    // ─────────────────────────
    // ROLL
    // ─────────────────────────

    if (command === "roll") {
        const max =
            Number(args[0]) || 100;

        if (
            max < 2 ||
            max > 1000000
        ) {
            await message.reply(
                `${EMOJIS.skull} choose a number between 2 and 1,000,000.`
            );

            return true;
        }

        const result =
            random(1, max);

        await message.reply(
            `${EMOJIS.exclamation} **${message.author.username}** rolled **${result}** / ${max}.`
        );

        return true;
    }

    // ─────────────────────────
    // DICE
    // ─────────────────────────

    if (command === "dice") {
        const sides =
            Number(args[0]) || 6;

        if (
            sides < 2 ||
            sides > 1000
        ) {
            await message.reply(
                `${EMOJIS.skull} dice can have between 2 and 1,000 sides.`
            );

            return true;
        }

        const result =
            random(1, sides);

        await message.reply(
            `${EMOJIS.card} **${result}** / ${sides}`
        );

        return true;
    }

    // ─────────────────────────
    // RPS
    // ─────────────────────────

    if (
        command === "rps" ||
        command === "rockpaperscissors"
    ) {
        const choices = [
            "rock",
            "paper",
            "scissors"
        ];

        const user =
            args[0]?.toLowerCase();

        if (!choices.includes(user)) {
            await message.reply(
                `${EMOJIS.card} choose **rock**, **paper**, or **scissors**.`
            );

            return true;
        }

        const bot =
            choices[
                random(
                    0,
                    choices.length - 1
                )
            ];

        let result;

        if (user === bot) {
            result = "it's a tie!";
        } else if (
            (user === "rock" &&
                bot === "scissors") ||
            (user === "paper" &&
                bot === "rock") ||
            (user === "scissors" &&
                bot === "paper")
        ) {
            result = `${EMOJIS.heart} you win!`;
        } else {
            result = `${EMOJIS.skull} i win!`;
        }

        await message.reply(
            `${EMOJIS.card} you chose **${user}**\n${EMOJIS.card} i chose **${bot}**\n\n**${result}**`
        );

        return true;
    }

    // ─────────────────────────
    // RATE
    // ─────────────────────────

    if (command === "rate") {
        const target =
            args.length
                ? await resolveUser(
                      message,
                      args.join(" ")
                  )
                : message.author;

        if (!target) {
            await message.reply(
                `${EMOJIS.skull} i couldn't find that user.`
            );

            return true;
        }

        const rating =
            random(0, 100);

        await message.reply(
            `${EMOJIS.exclamation} i rate **${target.username}** a **${rating}/100**.`
        );

        return true;
    }

    // ─────────────────────────
    // SHIP
    // ─────────────────────────

    if (command === "ship") {
        const mentions =
            [...message.mentions.users.values()];

        let users = mentions;

        if (users.length < 2) {
            const first =
                args[0]
                    ? await resolveUser(
                          message,
                          args[0]
                      )
                    : message.author;

            const second =
                args.slice(1).length
                    ? await resolveUser(
                          message,
                          args
                              .slice(1)
                              .join(" ")
                      )
                    : null;

            if (first && second) {
                users = [
                    first,
                    second
                ];
            }
        }

        if (users.length < 2) {
            await message.reply(
                `${EMOJIS.heart} give me two users!\n\`${PREFIX}ship @user1 @user2\``
            );

            return true;
        }

        const percentage =
            random(0, 100);

        const hearts =
            percentage >= 80
                ? "♡♡♡♡♡"
                : percentage >= 60
                ? "♡♡♡♡"
                : percentage >= 40
                ? "♡♡♡"
                : percentage >= 20
                ? "♡♡"
                : "♡";

        await message.reply({
            embeds: [
                new EmbedBuilder()
                    .setTitle(
                        `${EMOJIS.heart} shipping calculator`
                    )
                    .setDescription(
                        `${users[0]} + ${users[1]}\n\n${hearts}\n**${percentage}%**`
                    )
            ]
        });

        return true;
    }

    // ─────────────────────────
    // LOVE
    // ─────────────────────────

    if (command === "love") {
        const target =
            args.length
                ? await resolveUser(
                      message,
                      args.join(" ")
                  )
                : message.author;

        if (!target) {
            await message.reply(
                `${EMOJIS.skull} i couldn't find that user.`
            );

            return true;
        }

        const percentage =
            random(0, 100);

        await message.reply(
            `${EMOJIS.heart} **${message.author.username}** loves **${target.username}** **${percentage}%**!`
        );

        return true;
    }

    // ─────────────────────────
    // PP
    // ─────────────────────────

    if (command === "pp") {
        const target =
            args.length
                ? await resolveUser(
                      message,
                      args.join(" ")
                  )
                : message.author;

        if (!target) {
            await message.reply(
                `${EMOJIS.skull} i couldn't find that user.`
            );

            return true;
        }

        const size =
            random(1, 20);

        await message.reply(
            `${EMOJIS.skull} **${target.username}** pp size: **${"=".repeat(size)}D**`
        );

        return true;
    }

    // ─────────────────────────
    // ACTION COMMANDS
    // ─────────────────────────

    const actionNames = [
        "hug",
        "kiss",
        "pat",
        "slap",
        "bite",
        "boop",
        "highfive",
        "wave",
        "dance",
        "laugh",
        "cry"
    ];

    if (
        actionNames.includes(command)
    ) {
        const target =
            args.length
                ? await resolveUser(
                      message,
                      args.join(" ")
                  )
                : message.author;

        if (!target) {
            await message.reply(
                `${EMOJIS.skull} i couldn't find that user.`
            );

            return true;
        }

        const list =
            actions[command];

        const text =
            list[
                random(
                    0,
                    list.length - 1
                )
            ].replace(
                "{user}",
                `<@${target.id}>`
            );

        await message.reply(
            text
        );

        return true;
    }

    // ─────────────────────────
    // COMPLIMENT
    // ─────────────────────────

    if (command === "compliment") {
        const target =
            args.length
                ? await resolveUser(
                      message,
                      args.join(" ")
                  )
                : message.author;

        if (!target) {
            await message.reply(
                `${EMOJIS.skull} i couldn't find that user.`
            );

            return true;
        }

        const compliments = [
            "you're amazing ♡",
            "you're absolutely wonderful!",
            "you make everything better ✦",
            "you're doing great!",
            "you're genuinely awesome ♡",
            "you deserve all the good things!"
        ];

        await message.reply(
            `${EMOJIS.heart} <@${target.id}> ${compliments[random(0, compliments.length - 1)]}`
        );

        return true;
    }

    // ─────────────────────────
    // INSULT
    // ─────────────────────────

    if (command === "insult") {
        const target =
            args.length
                ? await resolveUser(
                      message,
                      args.join(" ")
                  )
                : message.author;

        if (!target) {
            await message.reply(
                `${EMOJIS.skull} i couldn't find that user.`
            );

            return true;
        }

        const insults = [
            "has the energy of a broken calculator.",
            "probably loses arguments with autocorrect.",
            "would somehow get lost in their own house.",
            "has one braincell and it's on vacation.",
            "is powered entirely by questionable decisions."
        ];

        await message.reply(
            `${EMOJIS.skull} <@${target.id}> ${insults[random(0, insults.length - 1)]}`
        );

        return true;
    }

    // ─────────────────────────
    // MOCK
    // ─────────────────────────

    if (command === "mock") {
        const text =
            args.join(" ");

        if (!text) {
            await message.reply(
                `${EMOJIS.skull} usage: \`${PREFIX}mock some text\``
            );

            return true;
        }

        let result = "";

        for (const char of text) {
            result +=
                Math.random() < 0.5
                    ? char.toLowerCase()
                    : char.toUpperCase();
        }

        await message.reply(
            `${EMOJIS.icecream} ${result}`
        );

        return true;
    }

    // ─────────────────────────
    // REVERSE
    // ─────────────────────────

    if (command === "reverse") {
        const text =
            args.join(" ");

        if (!text) {
            await message.reply(
                `${EMOJIS.skull} usage: \`${PREFIX}reverse some text\``
            );

            return true;
        }

        await message.reply(
            `${EMOJIS.card} ${text
                .split("")
                .reverse()
                .join("")}`
        );

        return true;
    }

    // ─────────────────────────
    // OWO
    // ─────────────────────────

    if (command === "owo") {
        const text =
            args.join(" ");

        if (!text) {
            await message.reply(
                `${EMOJIS.skull} usage: \`${PREFIX}owo some text\``
            );

            return true;
        }

        const owo =
            text
                .replace(/r/g, "w")
                .replace(/l/g, "w")
                .replace(/R/g, "W")
                .replace(/L/g, "W")
                .replace(
                    /n([aeiou])/gi,
                    "ny$1"
                );

        await message.reply(
            `${EMOJIS.icecream} ${owo} owo~ ${EMOJIS.heart}`
        );

        return true;
    }

    return false;
}

module.exports = {
    handleFun,
    resolveUser
};