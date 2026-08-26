export function success(res, data = null, message = null, statusCode = 200) {
  res.status(statusCode).json({ success: true, data, message })
}

export function error(res, message = 'Something went wrong', statusCode = 500, data = null) {
  res.status(statusCode).json({ success: false, data, message })
}

export function noContent(res) {
  res.status(204).end()
}
