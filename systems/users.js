const {
  EmbedBuilder
} = require("discord.js");

const PREFIX = process.env.PREFIX || ".";

// ─────────────────────────────────────
// HELPERS
// ─────────────────────────────────────

function actionEmbed(description) {
  return new EmbedBuilder()
    .setDescription(description);
}

async function findUser(message, input) {
  if (!input) {
    return null;
  }

  const mention =
    input.match(/^<@!?(\d+)>$/);

  const id =
    mention
      ? mention[1]
      : /^\d{17,20}$/.test(input)
        ? input
        : null;

  if (id) {
    try {
      return await message.client.users.fetch(id);
    } catch {
      return null;
    }
  }

  const search =
    input.toLowerCase();

  const member =
    message.guild.members.cache.find(
      m =>
        m.user.username.toLowerCase() === search ||
        m.displayName.toLowerCase() === search ||
        m.user.tag.toLowerCase() === search
    );

  if (member) {
    return member.user;
  }

  return null;
}

async function getMember(message, user) {
  if (!user) {
    return null;
  }

  const cached = message.guild.members.cache.get(user.id);
  if (cached) {
    return cached;
  }

  try {
    return await message.guild.members.fetch(user.id);
  } catch {
    return null;
  }
}

// ─────────────────────────────────────
// USER INFO
// ─────────────────────────────────────

async function userInfo(message, user) {
  if (!user) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}userinfo <mention | id | username>\``
        )
      ]
    });

    return true;
  }

  const member =
    await getMember(
      message,
      user
    );

  const created =
    `<t:${Math.floor(
      user.createdTimestamp / 1000
    )}:R>`;

  const joined =
    member
      ? `<t:${Math.floor(
          member.joinedTimestamp / 1000
        )}:R>`
      : "not in server";

  const roles =
    member
      ? member.roles.cache
          .filter(
            role =>
              role.id !== message.guild.id
          )
          .sort(
            (a, b) =>
              b.position - a.position
          )
          .map(
            role =>
              `<@&${role.id}>`
          )
          .slice(0, 15)
          .join(" ") || "none"
      : "not in server";

  await message.reply({
    embeds: [
      new EmbedBuilder()
        .setAuthor({
          name: user.tag,
          iconURL: user.displayAvatarURL({
            size: 128
          })
        })
        .setThumbnail(
          user.displayAvatarURL({
            size: 512
          })
        )
        .setDescription(
          `<a:s4_ribbon:1536105740396400641> **user information**\n\n` +
          `<:8_blade:1536075833792532600> user : ${user}\n` +
          `<a:02_hrt:1536090671201521758> id : \`${user.id}\`\n` +
          `<:8_blade:1536075833792532600> created : ${created}\n` +
          `<a:02_hrt:1536090671201521758> joined : ${joined}\n` +
          `<:8_blade:1536075833792532600> roles : ${roles}`
        )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// AVATAR
// ─────────────────────────────────────

async function avatar(message, user) {
  if (!user) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}avatar <mention | id | username>\``
        )
      ]
    });

    return true;
  }

  const avatarURL =
    user.displayAvatarURL({
      size: 4096,
      extension: "png",
      forceStatic: false
    });

  await message.reply({
    embeds: [
      new EmbedBuilder()
        .setAuthor({
          name: `${user.tag}'s avatar`,
          iconURL: avatarURL
        })
        .setImage(avatarURL)
        .setDescription(
          `[png](${avatarURL}) • [jpg](${user.displayAvatarURL({
            size: 4096,
            extension: "jpg"
          })})`
        )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// BANNER
// ─────────────────────────────────────

async function banner(message, user) {
  if (!user) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}banner <mention | id | username>\``
        )
      ]
    });

    return true;
  }

  let fullUser;

  try {
    fullUser =
      await message.client.users.fetch(
        user.id,
        {
          force: true
        }
      );
  } catch {
    fullUser = user;
  }

  if (!fullUser.banner) {
    await message.reply({
      embeds: [
        actionEmbed(
          `<a:1h_v_exclamationmark:1536099391503335424> ${user} doesn't have a banner.`
        )
      ]
    });

    return true;
  }

  const bannerURL =
    fullUser.bannerURL({
      size: 4096,
      extension: "png",
      forceStatic: false
    });

  await message.reply({
    embeds: [
      new EmbedBuilder()
        .setAuthor({
          name: `${fullUser.tag}'s banner`,
          iconURL:
            fullUser.displayAvatarURL({
              size: 128
            })
        })
        .setImage(bannerURL)
        .setDescription(
          `[png](${bannerURL})`
        )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// PERMISSIONS
// ─────────────────────────────────────

async function permissions(message, user) {
  if (!user) {
    await message.reply({
      embeds: [
        actionEmbed(
          `Usage: \`${PREFIX}permissions <mention | id | username>\``
        )
      ]
    });

    return true;
  }

  const member =
    await getMember(
      message,
      user
    );

  if (!member) {
    await message.reply({
      embeds: [
        actionEmbed(
          `<a:1h_v_exclamationmark:1536099391503335424> that user isn't a member of this server.`
        )
      ]
    });

    return true;
  }

  const permissionList =
    member.permissions
      .toArray()
      .map(
        permission =>
          `\`${permission.toLowerCase()}\``
      )
      .join(", ");

  await message.reply({
    embeds: [
      actionEmbed(
        `<a:s4_ribbon:1536105740396400641> **permissions for ${member.user.tag}**\n\n` +
        `${permissionList || "none"}`
      )
    ]
  });

  return true;
}

// ─────────────────────────────────────
// USER SHORTCUT
// ─────────────────────────────────────

async function user(message, user) {
  return userInfo(
    message,
    user
  );
}

// ─────────────────────────────────────
// ROUTER
// ─────────────────────────────────────

async function handleUsers(message) {
  if (message.author.bot) {
    return false;
  }

  if (!message.guild) {
    return false;
  }

  if (!message.content.startsWith(PREFIX)) {
    return false;
  }

  const args =
    message.content
      .slice(PREFIX.length)
      .trim()
      .split(/\s+/);

  const command =
    args.shift()?.toLowerCase();

  const target =
    args.join(" ").trim() ||
    message.author.id;

  const targetUser =
    await findUser(
      message,
      target
    );

  switch (command) {
    case "user":
      return user(
        message,
        targetUser
      );

    case "userinfo":
    case "whois":
      return userInfo(
        message,
        targetUser
      );

    case "avatar":
    case "av":
      return avatar(
        message,
        targetUser
      );

    case "banner":
      return banner(
        message,
        targetUser
      );

    case "permissions":
    case "perms":
      return permissions(
        message,
        targetUser
      );

    default:
      return false;
  }
}

module.exports = {
  handleUsers
};